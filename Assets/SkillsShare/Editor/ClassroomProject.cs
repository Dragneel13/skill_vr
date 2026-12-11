using System;
using System.IO;
using Unity.XR.CoreUtils;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEditor.XR.Management;
using UnityEditor.XR.Management.Metadata;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.XR;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactors;
using UnityEngine.XR.OpenXR.Features;
using UnityEngine.XR.OpenXR.Features.Interactions;
using UnityEngine.XR.OpenXR.Features.MetaQuestSupport;
using UnityEngine.XR.Management;
using UnityEngine.XR.OpenXR;
using UnityEditor.XR.OpenXR.Features;

namespace SkillShareVR.Editor
{
    public static class ClassroomProject
    {
        private const string Generated = "Assets/SkillsShare/Classroom";
        private const string ScenePath = Generated + "/AnatomyClassroom.unity";
        private const string LoaderType = "UnityEngine.XR.OpenXR.OpenXRLoader";

        [MenuItem("SKILLSHARE VR/Create Classroom Scene")]
        public static void CreateScene()
        {
            if (File.Exists(ScenePath))
            {
                Debug.Log("Classroom already exists. Open " + ScenePath);
                return;
            }

            Directory.CreateDirectory(Generated);
            AssetDatabase.Refresh();

            var renderer = ScriptableObject.CreateInstance<UniversalRendererData>();
            AssetDatabase.CreateAsset(renderer, Generated + "/ClassroomRenderer.asset");
            var pipeline = UniversalRenderPipelineAsset.Create(renderer);
            pipeline.msaaSampleCount = 4;
            pipeline.supportsHDR = false;
            pipeline.shadowDistance = 0;
            AssetDatabase.CreateAsset(pipeline, Generated + "/ClassroomPipeline.asset");
            GraphicsSettings.defaultRenderPipeline = pipeline;
            QualitySettings.renderPipeline = pipeline;

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            RenderSettings.ambientLight = new Color(0.54f, 0.62f, 0.70f);
            var light = new GameObject("Classroom key light").AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1.25f;
            light.transform.rotation = Quaternion.Euler(45f, -25f, 0f);

            var slate = Surface("Slate", new Color(0.13f, 0.19f, 0.25f));
            var wall = Surface("Wall", new Color(0.30f, 0.39f, 0.44f));
            var teal = Surface("Teal", new Color(0.12f, 0.54f, 0.51f));
            var highlighted = Surface("Selection", new Color(0.95f, 0.67f, 0.13f));
            var pointer = Surface("Pointer", Color.cyan, "Universal Render Pipeline/Unlit");

            var classroom = new GameObject("Classroom Origin").transform;
            Cube("Floor", classroom, new Vector3(0, -0.1f, 2), new Vector3(8, 0.2f, 10), slate);
            Cube("Back wall", classroom, new Vector3(0, 1.6f, 6.8f), new Vector3(8, 3.2f, 0.2f), wall);
            Cube("Left wall", classroom, new Vector3(-4, 1.6f, 2), new Vector3(0.2f, 3.2f, 10), wall);
            Cube("Right wall", classroom, new Vector3(4, 1.6f, 2), new Vector3(0.2f, 3.2f, 10), wall);
            Cube("Entry wall", classroom, new Vector3(0, 1.6f, -2.8f), new Vector3(8, 3.2f, 0.2f), wall);
            Cube("Model stand", classroom, new Vector3(0, 0.125f, 3.1f), new Vector3(1.7f, 0.25f, 0.9f), teal);

            var display = new GameObject("Anatomy Display").AddComponent<AnatomyDisplay>();
            display.transform.SetParent(classroom, false);
            var body = new GameObject("BodyParts3D Atlas").transform;
            body.SetParent(display.transform, false);
            body.localPosition = new Vector3(0, 0.25f, 3.2f);
            body.localScale = Vector3.one * 0.59f;
            body.localRotation = Quaternion.Euler(0, 180, 0);
            Label("Title", display.transform, new Vector3(0, 2.56f, 3.1f), "HUMAN ANATOMY", 0.024f);
            Label("Controls", display.transform, new Vector3(0, 2.31f, 3.1f),
                "Left stick: move   Right stick: turn", 0.012f);
            Label("Model caption", display.transform, new Vector3(0, 2.19f, 3.1f), "BodyParts3D anatomical atlas", 0.011f);
            display.Configure(Label("Selection Label", display.transform, new Vector3(1.32f, 1.45f, 3.04f),
                "Point and press trigger", 0.014f));

            var outline = Surface("Atlas Outline", new Color(0.56f, 0.72f, 0.80f, 0.18f));
            outline.SetFloat("_Surface", 1);
            outline.SetFloat("_SrcBlend", (float)BlendMode.SrcAlpha);
            outline.SetFloat("_DstBlend", (float)BlendMode.OneMinusSrcAlpha);
            outline.SetFloat("_ZWrite", 0);
            outline.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            outline.renderQueue = (int)RenderQueue.Transparent;
            var shell = AtlasSurface("body", "Body outline", body, outline);
            var muscleMaterial = new Material(outline) { color = new Color(0.61f, 0.20f, 0.21f, 0.48f) };
            AssetDatabase.CreateAsset(muscleMaterial, Generated + "/Atlas Muscles.mat");
            var muscles = AtlasSurface("muscles", "Superficial muscles", body, muscleMaterial);
            var skeleton = AtlasSurface("skeleton", "Skeleton", body, Surface("Atlas Skeleton", new Color(0.89f, 0.78f, 0.63f)));
            skeleton.SetActive(false);

            AtlasOrgan(body, display, highlighted, "heart", "Heart", new Color(0.66f, 0.13f, 0.20f));
            AtlasOrgan(body, display, highlighted, "lungs", "Lungs", new Color(0.76f, 0.37f, 0.43f));
            AtlasOrgan(body, display, highlighted, "liver", "Liver", new Color(0.43f, 0.19f, 0.16f));
            AtlasOrgan(body, display, highlighted, "brain", "Brain", new Color(0.71f, 0.52f, 0.59f));
            AtlasOrgan(body, display, highlighted, "kidneys", "Kidneys", new Color(0.55f, 0.21f, 0.39f));
            AtlasOrgan(body, display, highlighted, "stomach", "Stomach", new Color(0.76f, 0.43f, 0.27f));
            AtlasOrgan(body, display, highlighted, "intestines", "Intestines", new Color(0.69f, 0.39f, 0.28f));

            Label("Teacher station", classroom, new Vector3(-1.5f, 1.4f, 3.12f), "TEACHER", 0.013f);
            Label("Learner station", classroom, new Vector3(1.5f, 1.4f, 3.12f), "LEARNER", 0.013f);

            var manager = new GameObject("XR Interaction Manager").AddComponent<XRInteractionManager>();
            var room = display.gameObject.AddComponent<ClassroomSession>();
            room.Configure(display, body, shell, muscles, skeleton);
            string roomUrl = Environment.GetEnvironmentVariable("SKILLSHARE_ROOM_URL");
            if (!string.IsNullOrWhiteSpace(roomUrl)) room.ServerAddress = roomUrl;
            var console = new GameObject("Hybrid Room Console").AddComponent<ClassroomConsole>();
            console.transform.SetParent(classroom, false);
            console.transform.localPosition = new Vector3(-1.55f, 1.55f, 2.15f);
            console.Configure(room, manager, slate);
            var rig = new GameObject("Local XR Player");
            rig.layer = 2;
            var offset = new GameObject("Tracking Space");
            offset.transform.SetParent(rig.transform, false);
            var camera = new GameObject("Main Camera", typeof(Camera), typeof(AudioListener)).GetComponent<Camera>();
            camera.tag = "MainCamera";
            camera.transform.SetParent(offset.transform, false);
            camera.transform.localPosition = Vector3.up * 1.62f;
            camera.nearClipPlane = 0.07f;
            camera.farClipPlane = 30;
            var origin = rig.AddComponent<XROrigin>();
            origin.Camera = camera;
            origin.CameraFloorOffsetObject = offset;
            origin.RequestedTrackingOriginMode = XROrigin.TrackingOriginMode.Floor;

            var capsule = rig.AddComponent<CharacterController>();
            capsule.radius = 0.18f;
            capsule.height = 1.7f;
            capsule.center = Vector3.up * 0.85f;
            capsule.stepOffset = 0.12f;
            var left = Hand(offset.transform, XRNode.LeftHand, manager, teal, pointer);
            var right = Hand(offset.transform, XRNode.RightHand, manager, teal, pointer);
            rig.AddComponent<ClassroomPlayer>().Configure(camera.transform, left, right);

            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new InvalidOperationException("Classroom scene could not be saved.");

            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.SaveAssets();
        }

        [MenuItem("SKILLSHARE VR/Configure Quest Android")]
        public static void ConfigureQuest()
        {
            const BuildTargetGroup target = BuildTargetGroup.Android;
            if (!EditorBuildSettings.TryGetConfigObject(XRGeneralSettings.k_SettingsKey, out XRGeneralSettingsPerBuildTarget settings))
            {
                settings = ScriptableObject.CreateInstance<XRGeneralSettingsPerBuildTarget>();
                AssetDatabase.CreateAsset(settings, "Assets/SkillsShare/QuestXRSettings.asset");
                EditorBuildSettings.AddConfigObject(XRGeneralSettings.k_SettingsKey, settings, true);
            }

            if (!settings.HasManagerSettingsForBuildTarget(target))
                settings.CreateDefaultManagerSettingsForBuildTarget(target);
            var general = settings.SettingsForBuildTarget(target);
            general.InitManagerOnStart = true;
            EditorUtility.SetDirty(general);
            EditorUtility.SetDirty(settings);
            var manager = settings.ManagerSettingsForBuildTarget(target);
            if (!XRPackageMetadataStore.IsLoaderAssigned(LoaderType, target) &&
                !XRPackageMetadataStore.AssignLoader(manager, LoaderType, target))
                throw new InvalidOperationException("OpenXR loader could not be assigned for Android.");

            FeatureHelpers.RefreshFeatures(target);
            var openXR = OpenXRSettings.GetSettingsForBuildTargetGroup(target);
            if (openXR == null)
                throw new InvalidOperationException("OpenXR settings could not be created for Android.");
            EnableFeature<MetaQuestFeature>(openXR);
            EnableFeature<OculusTouchControllerProfile>(openXR);
            openXR.renderMode = OpenXRSettings.RenderMode.SinglePassInstanced;
            EditorUtility.SetDirty(openXR);

            PlayerSettings.companyName = "SkillShare VR";
            PlayerSettings.productName = "SkillShare VR Anatomy";
            PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.skillsharevr.anatomy");
            PlayerSettings.SetScriptingBackend(NamedBuildTarget.Android, ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
            PlayerSettings.Android.applicationEntry = AndroidApplicationEntry.GameActivity;
            PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
            PlayerSettings.Android.minSdkVersion = AndroidSdkVersions.AndroidApiLevel32;
            PlayerSettings.SetUseDefaultGraphicsAPIs(BuildTarget.Android, false);
            PlayerSettings.SetGraphicsAPIs(BuildTarget.Android, new[] { GraphicsDeviceType.Vulkan });
            EditorUserBuildSettings.buildAppBundle = false;
            AssetDatabase.SaveAssets();
        }

        [MenuItem("SKILLSHARE VR/Build Quest Development APK")]
        public static void BuildQuest()
        {
            if (!BuildPipeline.IsBuildTargetSupported(BuildTargetGroup.Android, BuildTarget.Android))
                throw new InvalidOperationException("Install Android Build Support, SDK/NDK and OpenJDK in Unity Hub.");

            CreateScene();
            ConfigureQuest();
            Directory.CreateDirectory("Builds");
            var result = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = new[] { ScenePath },
                target = BuildTarget.Android,
                locationPathName = "Builds/SkillShareVR-Anatomy.apk",
                options = BuildOptions.Development
            });

            if (result.summary.result != BuildResult.Succeeded)
                throw new InvalidOperationException("Quest build failed: " + result.summary.result);
        }

        private static void EnableFeature<TFeature>(OpenXRSettings settings) where TFeature : OpenXRFeature
        {
            var feature = settings.GetFeature<TFeature>();
            if (feature == null)
                throw new InvalidOperationException("Required Android OpenXR feature missing: " + typeof(TFeature).Name);

            feature.enabled = true;
            EditorUtility.SetDirty(feature);
        }

        private static ClassroomHand Hand(Transform parent, XRNode node, XRInteractionManager manager,
            Material shell, Material pointer)
        {
            var hand = new GameObject(node.ToString());
            hand.transform.SetParent(parent, false);
            var body = Primitive(PrimitiveType.Cube, "Controller visual", hand.transform,
                new Vector3(0, -0.025f, -0.045f), new Vector3(0.045f, 0.055f, 0.10f), shell);
            UnityEngine.Object.DestroyImmediate(body.GetComponent<Collider>());
            var visual = body.GetComponent<Renderer>();
            visual.enabled = false;
            var ray = hand.AddComponent<XRRayInteractor>();
            ray.interactionManager = manager;
            ray.maxRaycastDistance = 6;
            ray.lineType = XRRayInteractor.LineType.StraightLine;
            var line = hand.AddComponent<LineRenderer>();
            line.enabled = false;
            line.useWorldSpace = true;
            line.positionCount = 2;
            line.widthMultiplier = 0.004f;
            line.sharedMaterial = pointer;
            var classroomHand = hand.AddComponent<ClassroomHand>();
            var contact = new GameObject("Near interaction");
            contact.transform.SetParent(hand.transform, false);
            contact.layer = 2;
            var detector = contact.AddComponent<SphereCollider>();
            detector.radius = 0.10f;
            detector.isTrigger = true;
            var bodyPhysics = contact.AddComponent<Rigidbody>();
            bodyPhysics.isKinematic = true;
            bodyPhysics.useGravity = false;
            var direct = contact.AddComponent<XRDirectInteractor>();
            direct.interactionManager = manager;
            classroomHand.Configure(node, visual, direct);
            return classroomHand;
        }

        private static Material Surface(string name, Color color, string shader = "Universal Render Pipeline/Lit")
        {
            var material = new Material(Shader.Find(shader)) { name = name, color = color };
            AssetDatabase.CreateAsset(material, Generated + "/" + name + ".mat");
            return material;
        }

        private static GameObject Primitive(PrimitiveType type, string name, Transform parent,
            Vector3 position, Vector3 scale, Material material)
        {
            var item = GameObject.CreatePrimitive(type);
            item.name = name;
            item.transform.SetParent(parent, false);
            item.transform.localPosition = position;
            item.transform.localScale = scale;
            item.GetComponent<MeshRenderer>().sharedMaterial = material;
            return item;
        }

        private static void Cube(string name, Transform parent, Vector3 position, Vector3 scale, Material material)
        {
            Primitive(PrimitiveType.Cube, name, parent, position, scale, material);
        }

        private static GameObject AtlasSurface(string id, string label, Transform parent, Material material)
        {
            string path = $"Assets/SkillsShare/AnatomyAtlas/{id}.obj";
            var imported = AssetDatabase.LoadAssetAtPath<GameObject>(path);
            var source = imported != null ? imported.GetComponentInChildren<MeshFilter>() : null;
            if (source == null || source.sharedMesh == null)
                throw new InvalidOperationException("Could not import BodyParts3D mesh at " + path);

            var item = new GameObject(label, typeof(MeshFilter), typeof(MeshRenderer));
            item.transform.SetParent(parent, false);
            item.GetComponent<MeshFilter>().sharedMesh = source.sharedMesh;
            item.GetComponent<MeshRenderer>().sharedMaterial = material;
            return item;
        }

        private static void AtlasOrgan(Transform parent, AnatomyDisplay display, Material highlighted,
            string id, string label, Color color)
        {
            var item = AtlasSurface(id, label, parent, Surface(label, color));
            var collider = item.AddComponent<MeshCollider>();
            collider.sharedMesh = item.GetComponent<MeshFilter>().sharedMesh;
            item.AddComponent<AnatomyPart>().Configure(id, label, highlighted, display);
        }

        private static TextMesh Label(string name, Transform parent, Vector3 position, string text, float scale)
        {
            var label = new GameObject(name).AddComponent<TextMesh>();
            label.transform.SetParent(parent, false);
            label.transform.localPosition = position;

            label.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            label.GetComponent<MeshRenderer>().sharedMaterial = label.font.material;
            label.fontSize = 65;
            label.characterSize = scale;
            label.anchor = TextAnchor.MiddleCenter;
            label.alignment = TextAlignment.Center;
            label.color = Color.white;
            label.text = text;
            return label;
        }
    }
}
