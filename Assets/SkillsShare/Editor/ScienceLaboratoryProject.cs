using System;
using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using Object = UnityEngine.Object;

namespace SkillShareVR.Editor
{
    public static partial class ScienceLaboratoryProject
    {
        private const string Folder = "Assets/SkillsShare/ScienceLaboratory";
        private const string ScenePath = Folder + "/ScienceLaboratory.unity";
        private const string AnatomyPath = "Assets/SkillsShare/Classroom/AnatomyClassroom.unity";

        [MenuItem("SKILLSHARE VR/Create Science Laboratory")]
        public static void Create()
        {
            if (File.Exists(ScenePath))
            {
                var existing = EditorSceneManager.OpenScene(ScenePath);
                bool updated = AddStationFeedback();
                if (AddPhysicsExperiments()) updated = true;
                if (ArrangePhysicsPanels()) updated = true;
                if (AddChemistryAndBiology()) updated = true;
                if (updated) EditorSceneManager.SaveScene(existing);
                RegisterScene();
                Validate();
                return;
            }

            Directory.CreateDirectory(Folder);
            AssetDatabase.Refresh();
            var scene = EditorSceneManager.OpenScene(AnatomyPath);
            var classroom = GameObject.Find("Classroom Origin").transform;
            var room = Object.FindAnyObjectByType<ClassroomSession>();
            var console = Object.FindAnyObjectByType<ClassroomConsole>();
            var manager = Object.FindAnyObjectByType<XRInteractionManager>();
            console.transform.SetParent(null, true);
            console.transform.position = new Vector3(2.75f, 1.38f, 2.5f);
            console.transform.rotation = Quaternion.Euler(0, 24, 0);
            room.transform.SetParent(null, true);
            for (int i = room.transform.childCount - 1; i >= 0; i--)
                Object.DestroyImmediate(room.transform.GetChild(i).gameObject);
            Object.DestroyImmediate(room.GetComponent<AnatomyDisplay>());
            room.gameObject.name = "Science Room Session";
            room.ConfigureScience();
            string endpoint = Environment.GetEnvironmentVariable("SKILLSHARE_ROOM_URL");
            if (!string.IsNullOrWhiteSpace(endpoint)) room.ServerAddress = endpoint;
            Object.DestroyImmediate(classroom.gameObject);

            var root = new GameObject("Science Laboratory").transform;
            var floor = MaterialAsset("Porcelain", new Color(0.31f, 0.40f, 0.45f));
            var wall = MaterialAsset("Painted plaster", new Color(0.71f, 0.78f, 0.80f));
            var bench = MaterialAsset("Laboratory epoxy", new Color(0.09f, 0.15f, 0.18f));
            var cabinet = MaterialAsset("Powder coated cabinet", new Color(0.28f, 0.40f, 0.44f));
            var steel = MaterialAsset("Brushed steel", new Color(0.53f, 0.66f, 0.72f), 0.7f);
            var glass = MaterialAsset("Glass", new Color(0.44f, 0.80f, 0.88f, 0.30f), transparent:true);
            var cyan = MaterialAsset("Physics accent", new Color(0.16f, 0.68f, 0.85f));
            var orange = MaterialAsset("Chemistry accent", new Color(0.85f, 0.44f, 0.19f));
            var green = MaterialAsset("Biology accent", new Color(0.28f, 0.66f, 0.43f));
            var dark = MaterialAsset("Instrument housing", new Color(0.04f, 0.08f, 0.12f));
            var cream = MaterialAsset("Ceramic housing", new Color(0.84f, 0.90f, 0.88f));
            var violet = MaterialAsset("Specimen stain", new Color(0.60f, 0.30f, 0.63f));

            Box(root, "Floor", new Vector3(0, -0.10f, 3), new Vector3(11, 0.2f, 11), floor);
            Box(root, "Rear wall", new Vector3(0, 1.65f, 8.35f), new Vector3(11, 3.3f, 0.2f), wall);
            Box(root, "Left wall", new Vector3(-5.45f, 1.65f, 3), new Vector3(0.2f, 3.3f, 11), wall);
            Box(root, "Right wall", new Vector3(5.45f, 1.65f, 3), new Vector3(0.2f, 3.3f, 11), wall);
            Box(root, "Entry wall", new Vector3(0, 1.65f, -2.45f), new Vector3(11, 3.3f, 0.2f), wall);
            Box(root, "Rear service strip", new Vector3(0, 1.16f, 8.21f), new Vector3(10.7f, 0.26f, 0.07f), cabinet);
            Box(root, "Teacher presentation display", new Vector3(0, 2.37f, 8.19f), new Vector3(3.4f, 0.84f, 0.09f), dark);
            Text(root, "SCIENCE LABORATORY", new Vector3(0, 2.50f, 8.13f), 0.025f);
            Text(root, "Teacher presentation area", new Vector3(0, 2.23f, 8.13f), 0.014f);
            Workbench(root, new Vector3(0, 0, 7.12f), 2.12f, bench, cabinet, steel);
            var info = Text(root, "Select an instrument label to inspect it", new Vector3(0, 1.78f, 3.85f), 0.013f);
            var physics = Zone(root, "Physics Laboratory", -3.50f, cyan, bench, cabinet, steel);
            var chemistry = Zone(root, "Chemistry Laboratory", 0f, orange, bench, cabinet, steel);
            var biology = Zone(root, "Biology Laboratory", 3.50f, green, bench, cabinet, steel);

            Box(physics, "Pendulum base", new Vector3(-0.85f, 1.04f, 0.04f), new Vector3(0.82f, 0.08f, 0.43f), dark);
            Rod(physics, "Pendulum upright", new Vector3(-1.11f, 1.08f, 0.16f), new Vector3(-1.11f, 1.94f, 0.16f), .024f, steel);
            Rod(physics, "Crossbar", new Vector3(-1.11f, 1.94f, .16f), new Vector3(-.58f, 1.94f, .16f), .022f, steel);
            Rod(physics, "Suspension", new Vector3(-.65f, 1.94f, .15f), new Vector3(-.82f, 1.38f, -.06f), .006f, steel);
            Vessel(physics, "Machined pendulum bob", new Vector3(-.82f, 1.34f, -.06f), steel,
                (0,0),(.048f,0),(.053f,.02f),(.053f,.08f),(.048f,.10f),(0,.10f));
            Box(physics, "Optics rail", new Vector3(.53f, 1.04f, .04f), new Vector3(1.43f,.07f,.24f), steel);
            foreach (float x in new[] { .08f, .53f, .98f })
            {
                Box(physics, "Optics carriage", new Vector3(x,1.09f,.04f), new Vector3(.18f,.06f,.27f), dark);
                Rod(physics, "Optics mount", new Vector3(x,1.12f,.04f), new Vector3(x,1.38f,.04f), .017f, steel);
            }
            Box(physics, "Light source enclosure", new Vector3(.08f,1.39f,.04f), new Vector3(.20f,.12f,.13f), dark);
            Box(physics, "Light source aperture", new Vector3(.187f,1.39f,.04f), new Vector3(.018f,.063f,.063f), orange);
            var lens = Vessel(physics,"Convex lens",new Vector3(.53f,1.38f,.04f),glass,(0,-.028f),(.065f,-.016f),(.095f,0),(.065f,.016f),(0,.028f));
            lens.transform.localRotation = Quaternion.Euler(0,0,90);
            var mirror = Box(physics,"Front-surface mirror",new Vector3(.98f,1.41f,.04f),new Vector3(.02f,.18f,.18f),steel);
            mirror.transform.localRotation = Quaternion.Euler(0,30,0);

            Vessel(chemistry,"Beaker",new Vector3(-1.01f,1.00f,-.19f),glass,(0,0),(.12f,0),(.12f,.21f),(.128f,.22f),(.112f,.22f),(.112f,.018f),(0,.018f));
            Vessel(chemistry,"Erlenmeyer flask",new Vector3(.07f,1.00f,-.07f),glass,(0,0),(.13f,0),(.136f,.027f),(.055f,.19f),(.033f,.24f),(.033f,.31f),(.041f,.32f),(.028f,.32f),(.028f,.23f),(.12f,.022f),(0,.014f));
            Vessel(chemistry,"Flask solution",new Vector3(.07f,1.024f,-.07f),orange,(0,0),(.109f,0),(.084f,.052f),(0,.052f));
            Box(chemistry,"Titration stand base",new Vector3(.30f,1.035f,.26f),new Vector3(.48f,.07f,.28f),dark);
            Rod(chemistry,"Burette stand",new Vector3(.40f,1.07f,.30f),new Vector3(.40f,1.95f,.30f),.02f,steel);
            Rod(chemistry,"Burette clamp",new Vector3(.40f,1.70f,.30f),new Vector3(.07f,1.70f,-.07f),.016f,steel);
            Vessel(chemistry,"Graduated burette",new Vector3(.07f,1.38f,-.07f),glass,(.006f,0),(.013f,.08f),(.023f,.13f),(.023f,.60f),(.017f,.60f),(.017f,.13f),(.006f,.08f));
            Rod(chemistry,"Burette stopcock",new Vector3(.025f,1.49f,-.07f),new Vector3(.12f,1.49f,-.07f),.018f,cream);
            for (int i=0;i<12;i++) Box(chemistry,"Graduation",new Vector3(.07f,1.55f+i*.032f,-.093f),new Vector3(i%3==0?.024f:.012f,.003f,.003f),dark);
            Box(chemistry,"Test tube rack",new Vector3(.97f,1.045f,-.08f),new Vector3(.54f,.09f,.24f),cabinet);
            for(int i=0;i<4;i++) Vessel(chemistry,"Test tube",new Vector3(.78f+i*.12f,1.06f,-.08f),glass,(0,0),(.024f,.008f),(.033f,.033f),(.033f,.25f),(.027f,.25f),(.027f,.038f),(0,.012f));

            Box(biology,"Microscope foot",new Vector3(-.86f,1.06f,-.06f),new Vector3(.51f,.12f,.42f),cream);
            var support = Box(biology,"Inclined microscope body",new Vector3(-.89f,1.39f,.12f),new Vector3(.19f,.63f,.20f),cream);
            support.transform.localRotation = Quaternion.Euler(-13,0,0);
            Box(biology,"Mechanical stage",new Vector3(-.86f,1.32f,-.10f),new Vector3(.36f,.045f,.32f),dark);
            Box(biology,"Prepared slide",new Vector3(-.88f,1.351f,-.15f),new Vector3(.16f,.012f,.062f),glass);
            Rod(biology,"Microscope objective",new Vector3(-.86f,1.37f,-.10f),new Vector3(-.86f,1.58f,-.10f),.046f,steel);
            Rod(biology,"Eyepiece",new Vector3(-.86f,1.60f,-.10f),new Vector3(-.86f,1.83f,.02f),.064f,dark);
            Rod(biology,"Fine focus wheels",new Vector3(-1.04f,1.40f,.14f),new Vector3(-.74f,1.40f,.14f),.065f,dark);
            Cell(biology,"Animal cell cutaway",new Vector3(.02f,1.055f,.04f),violet,glass,cream,false);
            Cell(biology,"Plant cell cutaway",new Vector3(.79f,1.055f,.04f),green,glass,violet,true);
            Box(biology,"Specimen slide tray",new Vector3(.57f,1.025f,-.36f),new Vector3(.85f,.05f,.16f),dark);
            for(int i=0;i<5;i++) Box(biology,"Prepared specimen slide",new Vector3(.27f+i*.15f,1.055f,-.36f),new Vector3(.096f,.014f,.11f),glass);

            Station(physics, "Pendulum", -.80f, cyan, manager, info, "Pendulum: identify the pivot, bob and suspension.");
            Station(physics, "Optics", .76f, cyan, manager, info, "Optics: identify the light source, lens and mirror.");
            Station(chemistry, "Titration", -.76f, orange, manager, info, "Titration: identify the burette, stopcock and flask.");
            Station(chemistry, "Catalyst", .76f, orange, manager, info, "Catalyst station: inspect the beaker and test-tube rack.");
            Station(biology, "Microscope", -.76f, green, manager, info, "Microscope: identify the eyepiece, objective and slide.");
            Station(biology, "Cells", .76f, green, manager, info, "Cells: compare animal and plant cutaway models.");
            AddStationFeedback();
            AddPhysicsExperiments();
            ArrangePhysicsPanels();
            AddChemistryAndBiology();

            if (!EditorSceneManager.SaveScene(scene, ScenePath)) throw new InvalidOperationException("Science scene could not be saved.");
            RegisterScene();
            AssetDatabase.SaveAssets();
            Validate();
        }

        private static Transform Zone(Transform root,string title,float x,Material accent,Material bench,Material cabinetry,Material steel)
        {
            var zone = new GameObject(title).transform;
            zone.SetParent(root,false);
            zone.localPosition = new Vector3(x,0,5.2f);
            Workbench(zone,Vector3.zero,2.88f,bench,cabinetry,steel);
            Box(zone,"Section fascia",new Vector3(0,2.21f,.54f),new Vector3(2.82f,.35f,.09f),accent);
            Text(zone,title,new Vector3(0,2.21f,.48f),.020f);
            return zone;
        }

        private static void Workbench(Transform parent,Vector3 location,float width,Material top,Material cabinet,Material steel)
        {
            Box(parent,"Worktop",location+new Vector3(0,.96f,0),new Vector3(width,.08f,1.04f),top);
            foreach(float x in new[]{-width*.34f,width*.34f})
            {
                Box(parent,"Cabinet",location+new Vector3(x,.48f,0),new Vector3(width*.29f,.88f,.87f),cabinet);
                for(int row=0;row<3;row++)
                {
                    Box(parent,"Drawer face",location+new Vector3(x,.24f+row*.25f,-.445f),new Vector3(width*.27f,.22f,.027f),cabinet);
                    Box(parent,"Recessed drawer pull",location+new Vector3(x,.29f+row*.25f,-.469f),new Vector3(.14f,.021f,.02f),steel);
                }
            }
        }

        private static void Cell(Transform parent,string name,Vector3 pos,Material membrane,Material cytoplasm,Material nucleus,bool plant)
        {
            var cell = Vessel(parent,name,pos,membrane,(0,0),(.12f,0),(.24f,.08f),(.25f,.16f),(.225f,.16f),(.215f,.085f),(.12f,.025f),(0,.025f));
            if(plant) cell.transform.localScale = new Vector3(1.15f,1,.83f);
            Vessel(parent,"Cytoplasm",pos+Vector3.up*.026f,cytoplasm,(0,0),(.206f,0),(.219f,.082f),(0,.082f));
            Vessel(parent,"Nucleus",pos+new Vector3(-.04f,.11f,.01f),nucleus,(0,0),(.07f,0),(.08f,.04f),(.06f,.076f),(0,.087f));
            for(int i=0;i<5;i++)
            {
                float angle=i*72*Mathf.Deg2Rad;
                var body = Vessel(parent,plant?"Chloroplast":"Mitochondrion",pos+new Vector3(.15f*Mathf.Cos(angle),.11f,.15f*Mathf.Sin(angle)),
                    membrane,(0,0),(.023f,0),(.03f,.012f),(.02f,.029f),(0,.032f));
                body.transform.localScale = new Vector3(1.4f,1,.7f);
            }
        }

        private static void Station(Transform parent,string title,float x,Material material,XRInteractionManager manager,TextMesh info,string description)
        {
            var button = Box(parent,title+" inspection station",new Vector3(x,.77f,-.55f),new Vector3(.80f,.19f,.08f),material);
            Text(parent,title,new Vector3(x,.77f,-.602f),.016f);
            var interactable = button.AddComponent<XRSimpleInteractable>();
            interactable.interactionManager = manager;
            var station = button.AddComponent<ScienceStation>();
            station.Configure(title,description,info);
        }

        private static TextMesh Text(Transform parent,string value,Vector3 position,float size)
        {
            var text = new GameObject(value).AddComponent<TextMesh>();
            text.transform.SetParent(parent,false);
            text.transform.localPosition=position;
            text.font=Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            text.GetComponent<MeshRenderer>().sharedMaterial=text.font.material;
            text.text=value;
            text.fontSize=48;
            text.characterSize=size;
            text.anchor=TextAnchor.MiddleCenter;
            text.alignment=TextAlignment.Center;
            text.color=Color.white;
            return text;
        }

        private static bool AddStationFeedback()
        {
            bool changed = false;
            var backdrop = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Instrument housing.mat");
            foreach (var station in Object.FindObjectsByType<ScienceStation>())
            {
                var parent = station.transform.parent;
                var name = station.name + " feedback";
                if (parent.Find(name)) continue;
                Vector3 position = station.transform.localPosition + new Vector3(0, -.20f, -.075f);
                var panel = new GameObject(name).transform;
                panel.SetParent(parent, false);
                panel.localPosition = position;
                var backing = Box(panel, "Background", Vector3.zero, new Vector3(1.08f, .19f, .035f), backdrop);
                Object.DestroyImmediate(backing.GetComponent<Collider>());
                string detail = station.Description.Substring(station.Description.IndexOf(':') + 1).Trim();
                int middle = detail.IndexOf(' ', detail.Length / 2);
                if (middle >= 0) detail = detail.Substring(0, middle) + "\n" + detail.Substring(middle + 1);
                var label = Text(panel, detail, new Vector3(0, 0, -.020f), .009f);
                // Keep the label and backing together until the controller selects this station.
                station.SetLocalDisplay(label);
                panel.gameObject.SetActive(false);
                changed = true;
            }
            return changed;
        }

        private static bool AddPhysicsExperiments()
        {
            if (Object.FindAnyObjectByType<PhysicsBench>()) return false;
            var physics = GameObject.Find("Science Laboratory/Physics Laboratory").transform;
            var manager = Object.FindAnyObjectByType<XRInteractionManager>();
            var bench = physics.gameObject.AddComponent<PhysicsBench>();
            var dark = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Instrument housing.mat");
            var keys = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Physics accent.mat");
            var glass = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Glass.mat");
            var slab = Box(physics, "Plane-parallel glass slab", new Vector3(.98f, 1.41f, .04f),
                new Vector3(.28f, .19f, .52f), glass);
            Object.DestroyImmediate(slab.GetComponent<Collider>());
            physics.Find("Suspension").gameObject.SetActive(false);
            var lines = new[]
            {
                PhysicsLine(physics, "Pendulum suspension", "Suspension silver", Color.white, .009f),
                PhysicsLine(physics, "Incident ray", "Incident amber", new Color(1f, .63f, .04f), .018f),
                PhysicsLine(physics, "Reflected ray", "Reflected magenta", new Color(1f, .15f, .41f), .018f),
                PhysicsLine(physics, "Refracted ray", "Refracted green", new Color(.16f, 1f, .52f), .016f),
                PhysicsLine(physics, "Emergent ray", "Emergent cyan", new Color(.11f, .84f, 1f), .018f)
            };
            var pendulum = PhysicsPanel(physics, "Simple Pendulum", -.80f, dark);
            var optics = PhysicsPanel(physics, "Reflection / Refraction", .80f, dark);
            var pendulumReadout = Text(pendulum, "", new Vector3(0, .24f, -.025f), .010f);
            pendulumReadout.gameObject.name = "Pendulum measurements";
            var opticsReadout = Text(optics, "", new Vector3(0, .24f, -.025f), .010f);
            opticsReadout.gameObject.name = "Optics measurements";
            bench.Configure(physics.Find("Machined pendulum bob"), physics.Find("Front-surface mirror"),
                physics.Find("Light source enclosure"), physics.Find("Light source aperture"), physics.Find("Convex lens"),
                slab.transform, lines, pendulumReadout, opticsReadout);

            PhysicsKey(pendulum, bench, manager, keys, 0, 0, "Length -", PhysicsControl.Operation.LengthLess);
            PhysicsKey(pendulum, bench, manager, keys, 1, 0, "Length +", PhysicsControl.Operation.LengthMore);
            PhysicsKey(pendulum, bench, manager, keys, 2, 0, "Start / stop", PhysicsControl.Operation.RunStop);
            PhysicsKey(pendulum, bench, manager, keys, 0, 1, "Release -", PhysicsControl.Operation.ReleaseLess);
            PhysicsKey(pendulum, bench, manager, keys, 1, 1, "Release +", PhysicsControl.Operation.ReleaseMore);
            PhysicsKey(pendulum, bench, manager, keys, 2, 1, "Restart", PhysicsControl.Operation.Restart);
            PhysicsKey(pendulum, bench, manager, keys, 1, 2, "Reset", PhysicsControl.Operation.PendulumReset);
            PhysicsKey(optics, bench, manager, keys, 0, 0, "Beam angle -", PhysicsControl.Operation.BeamLeft);
            PhysicsKey(optics, bench, manager, keys, 1, 0, "Beam angle +", PhysicsControl.Operation.BeamRight);
            PhysicsKey(optics, bench, manager, keys, 2, 0, "Beam on / off", PhysicsControl.Operation.Beam);
            PhysicsKey(optics, bench, manager, keys, 0, 1, "Mirror -", PhysicsControl.Operation.MirrorLeft);
            PhysicsKey(optics, bench, manager, keys, 1, 1, "Mirror +", PhysicsControl.Operation.MirrorRight);
            PhysicsKey(optics, bench, manager, keys, 2, 1, "Switch mode", PhysicsControl.Operation.Mode);
            PhysicsKey(optics, bench, manager, keys, 1, 2, "Reset", PhysicsControl.Operation.OpticsReset);
            bench.RenderBench();
            return true;
        }

        private static Transform PhysicsPanel(Transform parent, string label, float x, Material backing)
        {
            var panel = new GameObject(label + " controls").transform;
            panel.SetParent(parent, false);
            panel.localPosition = new Vector3(x, .46f, -.86f);
            var background = Box(panel, "Display housing", new Vector3(0,.05f,.02f),
                new Vector3(1.48f,.70f,.055f), backing);
            Object.DestroyImmediate(background.GetComponent<Collider>());
            Text(panel, label, new Vector3(0, .34f, -.025f), .018f);
            return panel;
        }

        private static bool ArrangePhysicsPanels()
        {
            var physics = Object.FindAnyObjectByType<PhysicsBench>().transform;
            var pendulum = physics.Find("Simple Pendulum controls");
            if (Mathf.Approximately(pendulum.Find("Simple Pendulum").GetComponent<TextMesh>().characterSize, .013f))
                return false;

            foreach (var (panelName, title, readout, inspector) in new[]
            {
                ("Simple Pendulum controls", "Simple Pendulum", "Pendulum measurements", "Pendulum"),
                ("Reflection / Refraction controls", "Reflection / Refraction", "Optics measurements", "Optics")
            })
            {
                // A literal slash in a GameObject name is not a hierarchy separator here.
                Transform panel = null;
                foreach (Transform child in physics)
                    if (child.name == panelName) { panel = child; break; }
                foreach (Transform child in panel)
                {
                    if (child.name == title) child.GetComponent<TextMesh>().characterSize = .013f;
                    if (child.name == readout)
                    {
                        child.localPosition = new Vector3(0, .205f, -.025f);
                        child.GetComponent<TextMesh>().characterSize = .009f;
                    }
                }
                var feedback = physics.Find(inspector + " inspection station feedback");
                var p = feedback.localPosition;
                feedback.localPosition = new Vector3(p.x, 1.08f, -.65f);
            }
            foreach (Transform child in physics)
                if (child.name == "Optics mount" && Mathf.Abs(child.localPosition.x - .53f) < .01f)
                    child.localPosition = new Vector3(.53f, child.localPosition.y, .40f);
            return true;
        }

        private static void PhysicsKey(Transform parent, PhysicsBench bench, XRInteractionManager manager,
            Material material, int column, int row, string caption, PhysicsControl.Operation action)
        {
            Vector3 position = new((column - 1) * .46f, .045f - row * .115f, -.045f);
            var key = Box(parent, action.ToString(), position, new Vector3(.43f,.095f,.045f), material);
            key.AddComponent<XRSimpleInteractable>().interactionManager = manager;
            key.AddComponent<PhysicsControl>().Configure(bench, action);
            Text(parent, caption, position + Vector3.back * .028f, .012f).color = new Color(.04f,.09f,.12f);
        }

        private static LineRenderer PhysicsLine(Transform parent, string label, string materialName, Color color, float width)
        {
            string path = Folder + "/" + materialName + ".mat";
            var material = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (!material)
            {
                material = new Material(Shader.Find("Universal Render Pipeline/Unlit")) { color = color };
                AssetDatabase.CreateAsset(material, path);
            }
            var line = new GameObject(label).AddComponent<LineRenderer>();
            line.transform.SetParent(parent, false);
            line.useWorldSpace = false;
            line.positionCount = 2;
            line.widthMultiplier = width;
            line.sharedMaterial = material;
            line.numCapVertices = 4;
            return line;
        }

        private static GameObject Box(Transform parent,string title,Vector3 position,Vector3 size,Material material)
        {
            var item=GameObject.CreatePrimitive(PrimitiveType.Cube);
            item.name=title;
            item.transform.SetParent(parent,false);
            item.transform.localPosition=position;
            item.transform.localScale=size;
            item.GetComponent<MeshRenderer>().sharedMaterial=material;
            return item;
        }

        private static void Rod(Transform parent,string title,Vector3 from,Vector3 to,float radius,Material material)
        {
            Vector3 offset=to-from;
            var rod=Vessel(parent,title,from,material,(0,0),(radius,0),(radius,offset.magnitude),(0,offset.magnitude));
            rod.transform.localRotation=Quaternion.FromToRotation(Vector3.up,offset);
        }

        // Revolve independently authored cross-sections into reusable solid or hollow equipment meshes.
        private static GameObject Vessel(Transform parent,string title,Vector3 position,Material material,params (float radius,float height)[] profile)
        {
            const int sides=32;
            var vertices=new List<Vector3>();
            var triangles=new List<int>();
            for(int ring=0;ring<profile.Length;ring++)
            for(int side=0;side<sides;side++)
            {
                float angle=2*Mathf.PI*side/sides;
                vertices.Add(new Vector3(profile[ring].radius*Mathf.Cos(angle),profile[ring].height,profile[ring].radius*Mathf.Sin(angle)));
                if(ring==profile.Length-1) continue;
                int a=ring*sides+side,b=ring*sides+(side+1)%sides;
                triangles.AddRange(new[]{a,a+sides,b,b,a+sides,b+sides});
            }
            var mesh=new Mesh{name=title};
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles,0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();
            AssetDatabase.CreateAsset(mesh,AssetDatabase.GenerateUniqueAssetPath(Folder+"/"+title+".asset"));
            var item=new GameObject(title,typeof(MeshFilter),typeof(MeshRenderer));
            item.transform.SetParent(parent,false);
            item.transform.localPosition=position;
            item.GetComponent<MeshFilter>().sharedMesh=mesh;
            item.GetComponent<MeshRenderer>().sharedMaterial=material;
            return item;
        }

        private static Material MaterialAsset(string name,Color color,float metal=0f,bool transparent=false)
        {
            var material=new Material(Shader.Find("Universal Render Pipeline/Lit")){name=name,color=color};
            material.SetFloat("_Metallic",metal);
            material.SetFloat("_Smoothness",.44f);
            if(transparent)
            {
                material.SetFloat("_Surface",1);
                material.SetFloat("_SrcBlend",(float)BlendMode.SrcAlpha);
                material.SetFloat("_DstBlend",(float)BlendMode.OneMinusSrcAlpha);
                material.SetFloat("_ZWrite",0);
                material.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
                material.renderQueue=(int)RenderQueue.Transparent;
            }
            AssetDatabase.CreateAsset(material,Folder+"/"+name+".mat");
            return material;
        }

        private static void RegisterScene()
        {
            var scenes=new List<EditorBuildSettingsScene>(EditorBuildSettings.scenes);
            if(!scenes.Exists(scene=>scene.path==ScenePath)) scenes.Add(new EditorBuildSettingsScene(ScenePath,true));
            EditorBuildSettings.scenes=scenes.ToArray();
        }

        public static void Validate()
        {
            var scene=EditorSceneManager.OpenScene(ScenePath);
            var room=Object.FindAnyObjectByType<ClassroomSession>();
            if (!scene.isLoaded || !room || !room.IsScienceLaboratory ||
                Object.FindObjectsByType<ScienceStation>().Length!=6 || Object.FindObjectsByType<ClassroomHand>().Length!=2 ||
                !Object.FindAnyObjectByType<ClassroomPlayer>() || !Object.FindAnyObjectByType<PhysicsBench>() ||
                Object.FindObjectsByType<PhysicsControl>().Length != 14 ||
                !Object.FindAnyObjectByType<ChemistryBench>() || !Object.FindAnyObjectByType<BiologyBench>())
                throw new InvalidOperationException("Science scene validation failed.");
            foreach (var root in scene.GetRootGameObjects())
            foreach (var item in root.GetComponentsInChildren<Transform>(true))
            {
                if (GameObjectUtility.GetMonoBehavioursWithMissingScriptCount(item.gameObject) != 0)
                    throw new InvalidOperationException("Missing script on " + item.name);
                if (item.TryGetComponent<MeshFilter>(out var filter) && !filter.sharedMesh)
                    throw new InvalidOperationException("Missing mesh on " + item.name);
                if (item.TryGetComponent<MeshRenderer>(out var renderer) && !renderer.sharedMaterial)
                    throw new InvalidOperationException("Missing material on " + item.name);
            }
            EditorSceneManager.OpenScene(AnatomyPath);
            if (!Object.FindAnyObjectByType<AnatomyDisplay>() ||
                Object.FindObjectsByType<AnatomyPart>(FindObjectsInactive.Include).Length!=7)
                throw new InvalidOperationException("Anatomy scene validation failed.");
            EditorSceneManager.OpenScene(ScenePath);
            Debug.Log("SCIENCE LAB SCENE VALIDATED: 6 inspection stations, 2 XR hands, science room, and existing anatomy scene.");
        }

        public static void Capture()
        {
            Create();
            string destination=Environment.GetEnvironmentVariable("SKILLSHARE_SCIENCE_SCREENSHOTS");
            if(string.IsNullOrWhiteSpace(destination)) throw new InvalidOperationException("Set SKILLSHARE_SCIENCE_SCREENSHOTS.");
            Directory.CreateDirectory(destination);
            var camera=new GameObject("Capture camera").AddComponent<Camera>();
            camera.fieldOfView=56;
            camera.stereoTargetEye=StereoTargetEyeMask.None;
            var target=new RenderTexture(1440,900,24);
            target.Create();
            var request=new UniversalRenderPipeline.SingleCameraRequest{destination=target};
            var view=new Texture2D(1440,900,TextureFormat.RGB24,false);
            foreach(var (file,eye,look) in new[]{
                ("Laboratory",new Vector3(0,2.40f,-1.80f),new Vector3(0,1.22f,5.5f)),
                ("Physics",new Vector3(-3.5f,1.75f,3.16f),new Vector3(-3.5f,1.39f,5.20f)),
                ("Chemistry",new Vector3(0,1.75f,3.16f),new Vector3(0,1.39f,5.20f)),
                ("Biology",new Vector3(3.5f,1.75f,3.16f),new Vector3(3.5f,1.39f,5.20f))})
            {
                camera.transform.position=eye;
                camera.transform.LookAt(look);
                RenderPipeline.SubmitRenderRequest(camera,request);
                RenderPipeline.SubmitRenderRequest(camera,request);
                RenderTexture.active=target;
                view.ReadPixels(new Rect(0,0,1440,900),0,0);
                view.Apply();
                File.WriteAllBytes(Path.Combine(destination,file+".png"),view.EncodeToPNG());
            }
            RenderTexture.active=null;
            Object.DestroyImmediate(view);
            Object.DestroyImmediate(target);
            Object.DestroyImmediate(camera.gameObject);
        }

        [MenuItem("SKILLSHARE VR/Build Science Quest Development APK")]
        public static void BuildQuest()
        {
            Create();
            ClassroomProject.ConfigureQuest();
            string output = Environment.GetEnvironmentVariable("SKILLSHARE_SCIENCE_APK");
            if (string.IsNullOrWhiteSpace(output)) output = "Builds/SkillShareVR-Science-development.apk";
            Directory.CreateDirectory(Path.GetDirectoryName(output));
            string anatomyId = PlayerSettings.GetApplicationIdentifier(NamedBuildTarget.Android);
            try
            {
                PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, "com.skillsharevr.sciencelab");
                var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions
                {
                    scenes = new[] { ScenePath, AnatomyPath },
                    locationPathName = output,
                    target = BuildTarget.Android,
                    options = BuildOptions.Development
                });
                if (report.summary.result != BuildResult.Succeeded)
                    throw new InvalidOperationException("Science APK build failed: " + report.summary.result);
            }
            finally
            {
                PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.Android, anatomyId);
                AssetDatabase.SaveAssets();
            }
        }
    }
}
