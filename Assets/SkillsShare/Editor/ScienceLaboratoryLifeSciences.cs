using System;
using UnityEditor;
using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using C = SkillShareVR.ChemistryBench.Operation;
using B = SkillShareVR.BiologyBench.Operation;
using Object = UnityEngine.Object;

namespace SkillShareVR.Editor
{
    public static partial class ScienceLaboratoryProject
    {
        private static bool AddChemistryAndBiology()
        {
            var existingBench = Object.FindAnyObjectByType<ChemistryBench>();
            var chemistry = GameObject.Find("Science Laboratory/Chemistry Laboratory").transform;
            var biology = GameObject.Find("Science Laboratory/Biology Laboratory").transform;
            var manager = Object.FindAnyObjectByType<XRInteractionManager>();
            var dark = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Instrument housing.mat");
            var orange = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Chemistry accent.mat");
            if (existingBench)
            {
                var panel = chemistry.Find("Acid-base titration controls");
                if (panel.Find("Flow rate slider")) return ImproveReadability(chemistry, biology);
                PlaceInspectionLabels(chemistry, "Titration", "Catalyst");
                PlaceInspectionLabels(biology, "Microscope", "Cells");
                AddRateSlider(panel, existingBench, manager, orange);
                ImproveReadability(chemistry, biology);
                return true;
            }
            PlaceInspectionLabels(chemistry, "Titration", "Catalyst");
            PlaceInspectionLabels(biology, "Microscope", "Cells");
            var green = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Biology accent.mat");
            var glass = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Glass.mat");
            var white = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Ceramic housing.mat");
            var purple = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Specimen stain.mat");
            var blue = AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Physics accent.mat");

            var titrationPanel = LabPanel(chemistry, "Acid-base titration", -.79f, dark, out var titrationText);
            var reactionPanel = LabPanel(chemistry, "Precipitation reaction", .79f, dark, out var reactionText);
            var experiment = chemistry.gameObject.AddComponent<ChemistryBench>();
            var drops = Vessel(chemistry, "Titrant drops", new Vector3(.07f,1.44f,-.07f),glass,
                (0,0),(.013f,.016f),(.007f,.035f),(0,.048f));
            var reactionLiquid = Vessel(chemistry,"Reaction mixture",new Vector3(-1.01f,1.018f,-.19f),glass,
                (0,0),(.104f,0),(.104f,.14f),(0,.14f));
            var solid = new GameObject("Calcium carbonate precipitate").transform;
            solid.SetParent(chemistry,false);
            solid.localPosition = new Vector3(-1.01f,1.023f,-.19f);
            for (int i=0; i<8; i++)
            {
                float angle=i*Mathf.PI*.25f;
                Vessel(solid,"Precipitate granule",new Vector3(.06f*Mathf.Cos(angle),.003f,.06f*Mathf.Sin(angle)),white,
                    (0,0),(.013f,0),(.017f,.012f),(.009f,.024f),(0,.024f));
            }
            experiment.Configure(chemistry.Find("Graduated burette"),chemistry.Find("Flask solution"),
                reactionLiquid.transform,drops,solid.gameObject,titrationText,reactionText);
            ChemistryKeys(titrationPanel,experiment,manager,orange,
                (C.Acid,"Acid"),(C.Base,"Base"),(C.Dock,"Pick / dock"),(C.Indicator,"Indicator"),(C.Flow,"Flow"),
                (C.Drop,"0.10 mL"),(C.TitrationReset,"Reset"));
            AddRateSlider(titrationPanel, experiment, manager, orange);
            ChemistryKeys(reactionPanel,experiment,manager,orange,
                (C.Pair,"Select pair"),(C.AddA,"Add 5 mL A"),(C.AddB,"Add 5 mL B"),(C.Mix,"Mix"),(C.ReactionReset,"Reset"));

            var microscopePanel = LabPanel(biology,"Virtual microscope",-.79f,dark,out var microscopeText);
            var cellPanel = LabPanel(biology,"3D cell exploration",.79f,dark,out var cellText);
            var cellModels = new GameObject("Interactive cell cutaways").transform;
            cellModels.SetParent(biology,false);
            cellModels.localPosition=new Vector3(.67f,1.45f,-.02f);
            var learning = biology.gameObject.AddComponent<BiologyBench>();
            var screenObject=GameObject.CreatePrimitive(PrimitiveType.Quad);
            screenObject.name="Simulated microscope view";
            screenObject.transform.SetParent(biology,false);
            screenObject.transform.localPosition=new Vector3(-.82f,1.70f,.43f);
            screenObject.transform.localScale=new Vector3(.70f,.51f,1);
            Object.DestroyImmediate(screenObject.GetComponent<Collider>());
            var screen=screenObject.GetComponent<MeshRenderer>();
            var screenMaterial=new Material(Shader.Find("Universal Render Pipeline/Unlit"));
            AssetDatabase.CreateAsset(screenMaterial,AssetDatabase.GenerateUniqueAssetPath(Folder+"/Specimen screen.mat"));
            screen.sharedMaterial=screenMaterial;
            var plantImage=SlideTexture(true);
            var animalImage=SlideTexture(false);
            var plant=DetailedCell(cellModels,true,learning,manager,green,glass,white,purple,blue);
            var animal=DetailedCell(cellModels,false,learning,manager,orange,glass,white,purple,blue);
            animal.SetActive(false);
            learning.Configure(screen,plantImage,animalImage,biology.Find("Prepared slide"),cellModels,plant,animal,
                microscopeText,cellText);
            BiologyKeys(microscopePanel,learning,manager,green,
                (B.Slide,"Slide"),(B.Place,"Place"),(B.Zoom,"Zoom"),(B.FocusNear,"Focus -"),(B.FocusFar,"Focus +"),
                (B.MicroscopeReset,"Reset"),(B.PanLeft,"Pan left"),(B.PanRight,"Pan right"),(B.PanUp,"Pan up"),(B.PanDown,"Pan down"));
            BiologyKeys(cellPanel,learning,manager,green,
                (B.CellType,"Plant / animal"),(B.Structure,"Next part"),(B.Isolate,"Isolate"),(B.RotateLeft,"Rotate left"),
                (B.RotateRight,"Rotate right"),(B.CellReset,"Reset"));
            ImproveReadability(chemistry, biology);
            return true;
        }

        private static bool ImproveReadability(Transform chemistry, Transform biology)
        {
            var screen = biology.Find("Simulated microscope view");
            var screenPosition = new Vector3(-.79f, 1.88f, -.72f);
            if (screen.localPosition == screenPosition) return false;
            screen.localPosition = screenPosition;
            screen.localScale = new Vector3(.88f, .58f, 1);
            foreach (var bench in new[] { chemistry, biology })
            {
                foreach (Transform panel in bench)
                {
                    if (!panel.name.EndsWith(" controls", StringComparison.Ordinal)) continue;
                    string title = panel.name.Substring(0, panel.name.Length - " controls".Length);
                    var readout = panel.Find(title + " readout").GetComponent<TextMesh>();
                    readout.alignment = TextAlignment.Center;
                    readout.characterSize = .009f;
                    readout.transform.localPosition = new Vector3(0, .255f, -.075f);
                    panel.Find(title).localPosition += Vector3.back * .05f;
                }
            }
            var rate = chemistry.Find("Acid-base titration controls/Rate").GetComponent<TextMesh>();
            rate.transform.localPosition = new Vector3(.235f, -.167f, -.085f);
            rate.color = Color.white;
            return true;
        }

        private static Transform LabPanel(Transform bench, string title, float x, Material backing, out TextMesh info)
        {
            var panel = new GameObject(title + " controls").transform;
            panel.SetParent(bench,false);
            panel.localPosition = new Vector3(x,.40f,-.90f);
            var housing = Box(panel,"Readout housing",new Vector3(0,.085f,.02f),new Vector3(1.49f,.73f,.055f),backing);
            Object.DestroyImmediate(housing.GetComponent<Collider>());
            Text(panel,title,new Vector3(0,.395f,-.025f),.014f);
            info=Text(panel,"",new Vector3(0,.25f,-.025f),.008f);
            info.gameObject.name=title+" readout";
            return panel;
        }

        private static void PlaceInspectionLabels(Transform bench, params string[] names)
        {
            foreach (string name in names)
            {
                var button = bench.Find(name + " inspection station");
                var label = bench.Find(name);
                button.localPosition = new Vector3(button.localPosition.x, 1.02f, -.85f);
                label.localPosition = button.localPosition + Vector3.back * .052f;
                var feedback = bench.Find(name + " inspection station feedback");
                if (feedback) feedback.localPosition = new Vector3(feedback.localPosition.x, 1.17f, -.85f);
            }
        }

        private static void AddRateSlider(Transform panel, ChemistryBench bench, XRInteractionManager manager, Material material)
        {
            var track = Box(panel, "Flow rate slider", new Vector3(.235f, -.10f, -.045f), new Vector3(.91f, .077f, .043f), material);
            track.AddComponent<XRSimpleInteractable>().interactionManager = manager;
            var knob = Box(panel, "Flow thumb", track.transform.localPosition + Vector3.back * .028f,
                new Vector3(.035f, .077f, .014f), AssetDatabase.LoadAssetAtPath<Material>(Folder + "/Ceramic housing.mat")).transform;
            Object.DestroyImmediate(knob.GetComponent<Collider>());
            knob.SetParent(track.transform, true);
            var readout = Text(panel, "Rate", track.transform.localPosition + Vector3.back * .038f, .010f);
            readout.color = new Color(.035f, .06f, .08f);
            track.AddComponent<LabExperimentControl>().ConfigureRateSlider(bench, knob, readout);
        }

        private static LabExperimentControl ExperimentKey(Transform parent, XRInteractionManager manager, Material mat, int index, string caption, string name)
        {
            Vector3 pos = new((index%3-1)*.47f,.09f-index/3*.095f,-.045f);
            var button=Box(parent,name,pos,new Vector3(.445f,.077f,.043f),mat);
            button.AddComponent<XRSimpleInteractable>().interactionManager=manager;
            Text(parent,caption,pos+Vector3.back*.027f,.010f).color=new Color(.035f,.06f,.08f);
            return button.AddComponent<LabExperimentControl>();
        }

        private static void ChemistryKeys(Transform parent,ChemistryBench owner,XRInteractionManager manager,Material mat,
            params (C operation,string label)[] keys)
        {
            for(int i=0;i<keys.Length;i++)
                ExperimentKey(parent,manager,mat,i,keys[i].label,keys[i].operation.ToString()).Configure(owner,keys[i].operation);
        }

        private static void BiologyKeys(Transform parent,BiologyBench owner,XRInteractionManager manager,Material mat,
            params (B operation,string label)[] keys)
        {
            for(int i=0;i<keys.Length;i++)
                ExperimentKey(parent,manager,mat,i,keys[i].label,keys[i].operation.ToString()).Configure(owner,keys[i].operation);
        }

        private static GameObject DetailedCell(Transform parent,bool plant,BiologyBench owner,XRInteractionManager manager,
            Material membrane,Material glass,Material white,Material purple,Material blue)
        {
            var model=new GameObject(plant?"Plant cell schematic":"Animal cell schematic").transform;
            model.SetParent(parent,false);
            string[] names={"Membrane","Cytoplasm","Nucleus","Mitochondria","Ribosomes","Endoplasmic reticulum",
                "Golgi apparatus","Vacuole","Chloroplast"};
            for(int id=0;id<(plant?9:7);id++)
            {
                var part=new GameObject(names[id]).transform;
                part.SetParent(model,false);
                switch(id)
                {
                    case 0:
                        var shell=Vessel(part,plant?"Cell wall and inner membrane":"Membrane cutaway",Vector3.zero,membrane,
                            (0,0),(.27f,0),(.42f,.10f),(.43f,.13f),(.40f,.13f),(.38f,.095f),(.26f,.025f),(0,.025f));
                        if(plant) shell.transform.localScale=new Vector3(1.13f,1,.79f);
                        break;
                    case 1: Vessel(part,"Cytoplasm layer",Vector3.up*.025f,glass,
                        (0,0),(.25f,0),(.364f,.072f),(0,.072f)); break;
                    case 2: Vessel(part,"Nuclear envelope",new Vector3(-.10f,.105f,.045f),purple,
                        (0,0),(.076f,0),(.107f,.068f),(.08f,.125f),(0,.145f));
                        Vessel(part,"Nucleolus",new Vector3(-.10f,.225f,.045f),white,(0,0),(.035f,0),(.026f,.032f),(0,.04f)); break;
                    case 3:
                        for(int j=0;j<2;j++)
                        {
                            Vector3 pos=new(.20f-j*.42f,.14f,-.16f+j*.27f);
                            var mitochondrion=Vessel(part,"Mitochondrion cross-section",pos,blue,
                                (0,0),(.042f,0),(.062f,.028f),(.048f,.058f),(0,.064f));
                            mitochondrion.transform.localScale=new Vector3(1.6f,1,.64f);
                            for(int k=0;k<4;k++) Box(part,"Crista fold",pos+new Vector3((k-1.5f)*.028f,.056f,0),
                                new Vector3(.012f,.011f,.046f),white);
                        }
                        break;
                    case 4:
                        for(int j=0;j<9;j++)
                            Vessel(part,"Ribosome cluster",new Vector3(-.19f+j*.031f,.105f,-.22f+.025f*Mathf.Sin(j)),white,
                                (0,0),(.010f,0),(.012f,.012f),(0,.017f));
                        break;
                    case 5: CurvedSheets(part,new Vector3(-.11f,.135f,.04f),.135f,blue,4,195); break;
                    case 6: CurvedSheets(part,new Vector3(.17f,.155f,.09f),.070f,purple,4,132); break;
                    case 7:
                        var vacuole=Vessel(part,"Central vacuole",new Vector3(.04f,.105f,.14f),glass,
                            (0,0),(.092f,0),(.125f,.039f),(.095f,.073f),(0,.086f));
                        vacuole.transform.localScale=new Vector3(1.13f,1,.69f);
                        break;
                    case 8:
                        for(int j=0;j<3;j++)
                        {
                            Vector3 pos=new(-.22f+j*.14f,.14f,.21f-j*.12f);
                            var chloroplast=Vessel(part,"Chloroplast envelope",pos,membrane,
                                (0,0),(.043f,0),(.047f,.031f),(.035f,.043f),(0,.048f));
                            chloroplast.transform.localScale=new Vector3(1.4f,1,.60f);
                            for(int k=0;k<3;k++) Box(part,"Granum stack",pos+new Vector3((k-1)*.026f,.043f,0),
                                new Vector3(.017f,.012f,.030f),white);
                        }
                        break;
                }
                foreach(var renderer in part.GetComponentsInChildren<MeshRenderer>())
                {
                    var piece=renderer.gameObject;
                    if(!piece.TryGetComponent<Collider>(out _))
                    {
                        var collider=piece.AddComponent<MeshCollider>();
                        collider.sharedMesh=piece.GetComponent<MeshFilter>().sharedMesh;
                    }
                }
                part.gameObject.AddComponent<XRSimpleInteractable>().interactionManager=manager;
                part.gameObject.AddComponent<LabExperimentControl>().Configure(owner,id);
            }
            return model.gameObject;
        }

        private static void CurvedSheets(Transform parent,Vector3 center,float radius,Material material,int layers,float arc)
        {
            const int steps=30;
            for(int layer=0;layer<layers;layer++)
            {
                var vertices=new Vector3[(steps+1)*2];
                var indices=new int[steps*12];
                for(int i=0;i<=steps;i++)
                {
                    float angle=(-arc*.5f+arc*i/steps)*Mathf.Deg2Rad;
                    float width=radius*(1 + layer*.10f);
                    var radial=new Vector3(Mathf.Cos(angle),0,Mathf.Sin(angle));
                    var height=Vector3.up*(layer*.021f+.007f*Mathf.Cos(angle*3));
                    vertices[2*i]=center+radial*(width-.019f)+height;
                    vertices[2*i+1]=center+radial*width+height;
                    if(i==steps) continue;
                    int p=2*i;
                    int n=i*12;
                    int[] faces={p,p+2,p+1,p+1,p+2,p+3,p,p+1,p+2,p+1,p+3,p+2};
                    Array.Copy(faces,0,indices,n,12);
                }
                var mesh=new Mesh{name=parent.name+" curved membrane"};
                mesh.vertices=vertices;
                mesh.triangles=indices;
                mesh.RecalculateNormals();
                mesh.RecalculateBounds();
                AssetDatabase.CreateAsset(mesh,AssetDatabase.GenerateUniqueAssetPath(Folder+"/"+mesh.name+".asset"));
                var sheet=new GameObject(mesh.name,typeof(MeshFilter),typeof(MeshRenderer));
                sheet.transform.SetParent(parent,false);
                sheet.GetComponent<MeshFilter>().sharedMesh=mesh;
                sheet.GetComponent<MeshRenderer>().sharedMaterial=material;
            }
        }

        private static Texture2D SlideTexture(bool plant)
        {
            const int pixels=512;
            var texture=new Texture2D(pixels,pixels,TextureFormat.RGBA32,true);
            texture.wrapMode=TextureWrapMode.Clamp;
            texture.filterMode=FilterMode.Trilinear;
            var colors=new Color32[pixels*pixels];
            for(int y=0;y<pixels;y++)
            for(int x=0;x<pixels;x++)
            {
                float nx=x/(float)pixels, ny=y/(float)pixels;
                float gx=nx*(plant?7:5)+.17f*Mathf.Sin(ny*15)+ (plant?0:.13f*Mathf.Sin(nx*24));
                float gy=ny*(plant?10:6)+.11f*Mathf.Sin(nx*25);
                float dx=Mathf.Repeat(gx,1)-.5f, dy=Mathf.Repeat(gy,1)-.5f;
                float variation=.022f*Mathf.Sin(x*1.24f+y*.83f);
                float outline=plant?Mathf.Max(Mathf.Abs(dx),Mathf.Abs(dy)):Mathf.Sqrt(dx*dx+dy*dy);
                float nucleus=new Vector2(dx-.075f,dy+.06f).magnitude;
                Color shade=plant?new Color(.81f,.92f,.67f):new Color(.97f,.84f,.89f);
                if(outline>.445f) shade=plant?new Color(.24f,.50f,.28f):new Color(.66f,.39f,.58f);
                if(!plant && outline>.49f) shade=new Color(.99f,.94f,.97f);
                if(nucleus<.092f) shade=new Color(.48f,.26f,.59f);
                colors[y*pixels+x]=shade+new Color(variation,variation,variation,0);
            }
            texture.SetPixels32(colors);
            texture.Apply(true);
            string name=plant?"Illustrated onion slide":"Illustrated cheek slide";
            AssetDatabase.CreateAsset(texture,AssetDatabase.GenerateUniqueAssetPath(Folder+"/"+name+".asset"));
            return texture;
        }
    }
}
