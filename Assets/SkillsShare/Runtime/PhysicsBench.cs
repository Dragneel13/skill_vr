using UnityEngine;

namespace SkillShareVR
{
    public sealed class PhysicsBench : MonoBehaviour
    {
        public const float Gravity = 9.81f;
        public const float GlassIndex = 1.50f;
        private static readonly Vector3 Pivot = new(-0.65f, 1.94f, .15f);
        private static readonly Vector3 Optic = new(.98f, 1.41f, .04f);
        private const float SlabWidth = .28f;

        [SerializeField] private Transform bob, mirror, source, aperture, lens, glass;
        [SerializeField] private LineRenderer suspension, incident, reflected, refracted, emergent;
        [SerializeField] private TextMesh pendulumReadout, opticsReadout;

        public float Length { get; private set; } = .50f;
        public int ReleaseAngle { get; private set; } = 15;
        public int BeamAngle { get; private set; } = 25;
        public int MirrorAngle { get; private set; }
        public bool Running { get; private set; }
        public bool Refract { get; private set; }
        public bool BeamOn { get; private set; } = true;
        public float Period => 2 * Mathf.PI * Mathf.Sqrt(Length / Gravity);

        private double elapsed;
        public void Configure(Transform pendulumBob, Transform mirrorFace, Transform lightSource,
            Transform lightAperture, Transform existingLens, Transform glassSlab, LineRenderer[] lines,
            TextMesh pendulumDisplay, TextMesh opticsDisplay)
        {
            bob = pendulumBob;
            mirror = mirrorFace;
            source = lightSource;
            aperture = lightAperture;
            lens = existingLens;
            glass = glassSlab;
            suspension = lines[0];
            incident = lines[1];
            reflected = lines[2];
            refracted = lines[3];
            emergent = lines[4];
            pendulumReadout = pendulumDisplay;
            opticsReadout = opticsDisplay;
        }

        public static float TransmittedAngle(float incidence, float fromIndex, float toIndex) =>
            Mathf.Asin(Mathf.Clamp(fromIndex / toIndex * Mathf.Sin(incidence * Mathf.Deg2Rad), -1f, 1f)) * Mathf.Rad2Deg;

        private void Awake()
        {
            RenderBench();
        }

        private void Update()
        {
            if (!Running) return;
            elapsed += Time.deltaTime;
            PositionPendulum();
        }

        public void TogglePendulum()
        {
            Running = !Running;
            DrawPendulum();
        }

        public void ChangeLength(int direction)
        {
            Length = Mathf.Clamp(Mathf.Round((Length + direction * .05f) * 100f) / 100f, .30f, .75f);
            RewindPendulum();
        }

        public void ChangeReleaseAngle(int direction)
        {
            ReleaseAngle = Mathf.Clamp(ReleaseAngle + direction * 5, 5, 25);
            RewindPendulum();
        }

        public void RestartPendulum()
        {
            elapsed = 0;
            Running = true;
            DrawPendulum();
        }

        public void ResetPendulum()
        {
            Length = .50f;
            ReleaseAngle = 15;
            RewindPendulum();
        }

        private void RewindPendulum()
        {
            elapsed = 0;
            Running = false;
            DrawPendulum();
        }

        public void ChangeBeam(int direction)
        {
            BeamAngle = Mathf.Clamp(BeamAngle + direction * 5, -45, 45);
            DrawOptics();
        }

        public void ChangeMirror(int direction)
        {
            if (Refract) return;
            MirrorAngle = Mathf.Clamp(MirrorAngle + direction * 5, -20, 20);
            DrawOptics();
        }

        public void ToggleMode()
        {
            Refract = !Refract;
            DrawOptics();
        }

        public void ToggleBeam()
        {
            BeamOn = !BeamOn;
            DrawOptics();
        }

        public void ResetOptics()
        {
            BeamAngle = 25;
            MirrorAngle = 0;
            Refract = false;
            BeamOn = true;
            DrawOptics();
        }

        public void RenderBench()
        {
            DrawPendulum();
            DrawOptics();
        }

        private void DrawPendulum()
        {
            PositionPendulum();
            pendulumReadout.text = $"{(Running ? "RUNNING" : "STOPPED")}   L {Length:F2} m   Release {ReleaseAngle}°\n" +
                $"Period {Period:F2} s   Frequency {1 / Period:F2} Hz\n" +
                "T = 2*pi*sqrt(L/g)\nA longer pendulum takes more time per swing.";
        }

        private void PositionPendulum()
        {
            float phase = (float)(elapsed % Period) * 2f * Mathf.PI / Period;
            float angle = ReleaseAngle * Mathf.Deg2Rad * Mathf.Cos(phase);
            Vector3 center = Pivot + Length * new Vector3(Mathf.Sin(angle), -Mathf.Cos(angle), 0);
            // The authored bob's mesh origin is at its bottom.
            bob.localPosition = center - Vector3.up * .05f;
            Segment(suspension, Pivot, center);
        }

        private void DrawOptics()
        {
            mirror.gameObject.SetActive(!Refract);
            glass.gameObject.SetActive(Refract);
            lens.gameObject.SetActive(true);
            lens.localPosition = new Vector3(.53f, 1.38f, .40f);
            Quaternion beamRotation = Quaternion.Euler(0, BeamAngle, 0);
            Vector3 direction = beamRotation * Vector3.right;
            Vector3 impact = Refract ? Optic - Vector3.right * (SlabWidth * .5f) : Optic;
            Vector3 beamStart = impact - direction * .58f;
            source.localPosition = beamStart - beamRotation * Vector3.right * .107f;
            aperture.localPosition = beamStart;
            source.localRotation = aperture.localRotation = beamRotation;
            Segment(incident, beamStart, impact);
            incident.enabled = BeamOn;
            reflected.enabled = BeamOn && !Refract;
            refracted.enabled = emergent.enabled = BeamOn && Refract;

            if (Refract)
            {
                float angle = TransmittedAngle(BeamAngle, 1f, GlassIndex);
                Vector3 inside = Quaternion.Euler(0, angle, 0) * Vector3.right;
                Vector3 exitPoint = impact + inside * (SlabWidth / inside.x);
                Segment(refracted, impact, exitPoint);
                Segment(emergent, exitPoint, exitPoint + direction * .38f);
                opticsReadout.text = $"REFRACTION   Beam {(BeamOn ? "on" : "off")}\n" +
                    $"Air {Mathf.Abs(BeamAngle)}°  Glass {Mathf.Abs(angle):F1}°\n" +
                    "n1*sin(i) = n2*sin(r)\nGlass n = 1.50; light bends toward the normal.";
            }
            else
            {
                mirror.localRotation = Quaternion.Euler(0, MirrorAngle, 0);
                Vector3 normal = mirror.localRotation * Vector3.left;
                Vector3 outgoing = Vector3.Reflect(direction, normal);
                Segment(reflected, impact, impact + outgoing * .60f);
                float angle = Vector3.Angle(-direction, normal);
                opticsReadout.text = $"REFLECTION   Beam {(BeamOn ? "on" : "off")}\n" +
                    $"Incident {angle:F0}°  Reflected {angle:F0}°\n" +
                    $"Beam {BeamAngle}°   Mirror {MirrorAngle}°\nAngles are measured from the surface normal.";
            }
        }

        private static void Segment(LineRenderer line, Vector3 from, Vector3 to)
        {
            line.SetPosition(0, from);
            line.SetPosition(1, to);
        }
    }
}

