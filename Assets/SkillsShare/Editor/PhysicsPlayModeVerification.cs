using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using UnityEngine.XR.Interaction.Toolkit.Interactors;
using Object = UnityEngine.Object;

namespace SkillShareVR.Editor
{
    internal static class PhysicsPlayModeVerification
    {
        private const string Pending = "SkillShare.PhysicsVerification";

        public static void Run()
        {
            EditorSceneManager.OpenScene("Assets/SkillsShare/ScienceLaboratory/ScienceLaboratory.unity");
            SessionState.SetBool(Pending, true);
            EditorApplication.EnterPlaymode();
        }

        [InitializeOnLoadMethod]
        private static void Register() => EditorApplication.update += StartWhenPlaying;

        private static void StartWhenPlaying()
        {
            if (!EditorApplication.isPlaying || !SessionState.GetBool(Pending, false)) return;
            EditorApplication.update -= StartWhenPlaying;
            SessionState.EraseBool(Pending);
            Verify();
        }

        private static async void Verify()
        {
            try
            {
                var bench = Object.FindAnyObjectByType<PhysicsBench>();
                var manager = Object.FindAnyObjectByType<XRInteractionManager>();
                var ray = Object.FindObjectsByType<XRRayInteractor>().First();
                var controls = Object.FindObjectsByType<PhysicsControl>();
                void Press(string name)
                {
                    var key = controls.Single(control => control.name == name).GetComponent<XRSimpleInteractable>();
                    manager.SelectEnter((IXRSelectInteractor)ray, key);
                    manager.SelectExit((IXRSelectInteractor)ray, key);
                }

                Check(controls.Length == 14, "All Physics controls are present");
                Check(Object.FindObjectsByType<ScienceStation>().Length == 6, "Existing inspection stations");
                Check(Object.FindAnyObjectByType<ClassroomSession>().IsScienceLaboratory, "Science room session");
                var suspension = Line(bench, "Pendulum suspension");
                Vector3 release = suspension.GetPosition(1);
                Close(bench.Period, 1.4185f, .002f, "Default period in seconds");
                Close(Length(suspension), .50f, .0001f, "Visible string length");
                Press("LengthMore");
                Press("ReleaseMore");
                Close(bench.Length, .55f, .0001f, "Length control");
                Check(bench.ReleaseAngle == 20, "Release control");
                Close(Length(suspension), .55f, .0001f, "New visible string length");
                Close(Vector3.Angle(Direction(suspension), Vector3.down), 20, .1f, "Visible release angle");
                Close(bench.Period, 2f * Mathf.PI * Mathf.Sqrt(.55f / 9.81f), .0001f, "New calculated period");
                Check(GameObject.Find("Pendulum measurements").GetComponent<TextMesh>().text.Contains($"{bench.Period:F2} s"),
                    "Period readout uses the calculated value");
                Capture("Physics-Pendulum", new Vector3(-4.28f, 1.58f, 2.46f), new Vector3(-4.28f, 1.04f, 5.0f));
                Press("RunStop");
                Check(bench.Running, "Start");
                Vector3 initial = suspension.GetPosition(1);
                await Task.Delay(300);
                Check(Vector3.Distance(initial, suspension.GetPosition(1)) > .04f, "Pendulum actually oscillates");
                Press("RunStop");
                Check(!bench.Running, "Stop");
                Vector3 stopped = suspension.GetPosition(1);
                await Task.Delay(120);
                Check(Vector3.Distance(stopped, suspension.GetPosition(1)) < .0001f, "Stopped position holds");
                Press("Restart");
                Check(bench.Running && Vector3.Distance(initial, suspension.GetPosition(1)) < .001f, "Restart returns to release");
                Press("PendulumReset");
                Check(!bench.Running && Vector3.Distance(release, suspension.GetPosition(1)) < .001f, "Pendulum reset defaults");

                var incident = Line(bench, "Incident ray");
                var reflected = Line(bench, "Reflected ray");
                var inside = Line(bench, "Refracted ray");
                var emergent = Line(bench, "Emergent ray");
                var mirror = bench.transform.Find("Front-surface mirror");
                Press("BeamRight");
                Press("MirrorLeft");
                Vector3 normal = mirror.localRotation * Vector3.left;
                float incidence = Vector3.Angle(-Direction(incident), normal);
                Close(incidence, 35, .1f, "Independent beam and mirror controls");
                Close(Vector3.Angle(Direction(reflected), normal), incidence, .1f, "Equal incidence and reflection");
                Check(GameObject.Find("Optics measurements").GetComponent<TextMesh>().text.Contains("Incident 35°  Reflected 35°"),
                    "Reflection angles shown");
                Capture("Physics-Reflection", new Vector3(-2.69f, 2.01f, 2.88f), new Vector3(-2.69f, 1.03f, 4.95f));
                Press("Beam");
                Check(!incident.enabled && !reflected.enabled, "Beam off");
                Press("Beam");
                Press("Mode");
                Check(bench.Refract && inside.enabled && emergent.enabled && !reflected.enabled, "Refraction mode and visible segments");
                float refracted = Vector3.Angle(Direction(inside), Vector3.right);
                Close(refracted, 19.4712f, .1f, "Refraction angle at 30 degrees");
                Close(Mathf.Sin(30 * Mathf.Deg2Rad), PhysicsBench.GlassIndex * Mathf.Sin(refracted * Mathf.Deg2Rad),
                    .002f, "Snell's law from rendered directions");
                Close(Vector3.Angle(Direction(incident), Direction(emergent)), 0, .1f, "Parallel emergent ray");
                Check(Vector3.Distance(inside.GetPosition(1), emergent.GetPosition(0)) < .0001f, "Ray segments meet");
                Check(GameObject.Find("Optics measurements").GetComponent<TextMesh>().text.Contains("Glass 19.5°"),
                    "Refraction angle shown");
                Capture("Physics-Refraction", new Vector3(-2.69f, 2.01f, 2.88f), new Vector3(-2.69f, 1.03f, 4.95f));
                Press("BeamLeft");
                Check(bench.BeamAngle == 25, "Negative beam adjustment");
                Press("OpticsReset");
                Check(!bench.Refract && bench.BeamOn && bench.BeamAngle == 25 && bench.MirrorAngle == 0, "Optics reset");
                Debug.Log("PHYSICS PLAY MODE PASSED: XRI selection, period, timed motion, restart and reset, reflection, refraction and readouts.");
                EditorApplication.Exit(0);
            }
            catch (Exception error)
            {
                Debug.LogException(error);
                EditorApplication.Exit(1);
            }
        }

        private static LineRenderer Line(PhysicsBench bench, string name) =>
            bench.transform.Find(name).GetComponent<LineRenderer>();

        private static Vector3 Direction(LineRenderer line) => (line.GetPosition(1) - line.GetPosition(0)).normalized;
        private static float Length(LineRenderer line) => Vector3.Distance(line.GetPosition(0), line.GetPosition(1));

        private static void Check(bool condition, string detail)
        {
            if (!condition) throw new InvalidOperationException(detail);
            Debug.Log("PHYSICS CHECK: " + detail);
        }

        private static void Close(float actual, float expected, float tolerance, string detail) =>
            Check(Mathf.Abs(actual - expected) <= tolerance, $"{detail}: {actual:F4} (expected {expected:F4})");

        private static void Capture(string name, Vector3 eye, Vector3 view)
        {
            string folder = Environment.GetEnvironmentVariable("SKILLSHARE_PHYSICS_SCREENSHOTS");
            if (string.IsNullOrWhiteSpace(folder)) return;
            var camera = new GameObject("Physics verification camera").AddComponent<Camera>();
            camera.stereoTargetEye = StereoTargetEyeMask.None;
            camera.fieldOfView = 55;
            camera.transform.position = eye;
            camera.transform.LookAt(view);
            var target = new RenderTexture(1440, 900, 24);
            target.Create();
            var request = new UniversalRenderPipeline.SingleCameraRequest { destination = target };
            RenderPipeline.SubmitRenderRequest(camera, request);
            RenderPipeline.SubmitRenderRequest(camera, request);
            var image = new Texture2D(1440, 900, TextureFormat.RGB24, false);
            var previous = RenderTexture.active;
            RenderTexture.active = target;
            image.ReadPixels(new Rect(0, 0, 1440, 900), 0, 0);
            image.Apply();
            File.WriteAllBytes(Path.Combine(folder, name + ".png"), image.EncodeToPNG());
            RenderTexture.active = previous;
            Object.Destroy(image);
            Object.Destroy(target);
            Object.Destroy(camera.gameObject);
        }
    }
}

