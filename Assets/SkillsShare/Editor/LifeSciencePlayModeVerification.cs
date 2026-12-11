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
using C = SkillShareVR.ChemistryBench.Operation;
using Object = UnityEngine.Object;

namespace SkillShareVR.Editor
{
    internal static class LifeSciencePlayModeVerification
    {
        private const string Flag = "SkillShare.LifeScienceVerification";

        public static void Run()
        {
            EditorSceneManager.OpenScene("Assets/SkillsShare/ScienceLaboratory/ScienceLaboratory.unity");
            SessionState.SetBool(Flag,true);
            EditorApplication.EnterPlaymode();
        }

        [InitializeOnLoadMethod]
        private static void Register() => EditorApplication.update += Begin;

        private static void Begin()
        {
            if (!EditorApplication.isPlaying || !SessionState.GetBool(Flag,false)) return;
            SessionState.EraseBool(Flag);
            EditorApplication.update -= Begin;
            Verify();
        }

        private static async void Verify()
        {
            try
            {
                var chemistry=Object.FindAnyObjectByType<ChemistryBench>();
                var biology=Object.FindAnyObjectByType<BiologyBench>();
                var manager=Object.FindAnyObjectByType<XRInteractionManager>();
                var ray=Object.FindObjectsByType<XRRayInteractor>().First();
                void Press(Transform target)
                {
                    var control=target.GetComponent<XRSimpleInteractable>();
                    manager.SelectEnter((IXRSelectInteractor)ray,control);
                    manager.SelectExit((IXRSelectInteractor)ray,control);
                }
                void Key(Component bench,string panel,string name) => Press(bench.transform.Find(panel+" controls/"+name));
                void T(string name) => Key(chemistry,"Acid-base titration",name);
                void R(string name) => Key(chemistry,"Precipitation reaction",name);
                void M(string name) => Key(biology,"Virtual microscope",name);
                void E(string name) => Key(biology,"3D cell exploration",name);

                Check(Object.FindObjectsByType<ScienceStation>().Length==6 && Object.FindObjectsByType<PhysicsControl>().Length==14,
                    "Existing stations and Physics controls present");
                Close(ChemistryBench.CalculatePH(2,0,20),1,.001f,"Strong acid initial pH");
                Close(ChemistryBench.CalculatePH(2,2,40),7,.001f,"Equivalent amounts give pH 7 in ideal model");
                T("Acid"); T("Base");
                Close(chemistry.EquivalenceMl,15,.001f,"Different concentrations change equivalence volume");
                T("TitrationReset");
                Check(chemistry.Docked, "Reset starts with the burette docked");
                T("Drop");
                Close(chemistry.Delivered,.10f,.001f,"Fine dose works immediately after reset");
                T("TitrationReset");
                T("Dock"); await Task.Delay(60);
                Check(!chemistry.Docked,"Burette can be picked up");
                T("Dock"); Check(chemistry.Docked,"Burette returns to the stand");
                var rateSlider=chemistry.transform.Find("Acid-base titration controls/Flow rate slider");
                var origin=ray.rayOriginTransform;
                var oldPosition=origin.position;
                var oldRotation=origin.rotation;
                origin.SetPositionAndRotation(rateSlider.TransformPoint(new Vector3(.46f,0,-2)),rateSlider.rotation);
                var sliderControl=rateSlider.GetComponent<XRSimpleInteractable>();
                manager.SelectEnter((IXRSelectInteractor)ray,sliderControl);
                await Task.Delay(100);
                manager.SelectExit((IXRSelectInteractor)ray,sliderControl);
                origin.SetPositionAndRotation(oldPosition,oldRotation);
                Close(chemistry.FlowRate,4,.1f,"Ray slider changes the actual dosing rate");
                T("Indicator"); T("Flow");
                await Task.Delay(280);
                T("Flow");
                Check(chemistry.Delivered>0 && !chemistry.Flowing,"Flow raises delivered volume and can be stopped");
                float before=chemistry.Delivered;
                T("Drop");
                Close(chemistry.Delivered,before+.10f,.001f,"Fine dose is 0.10 mL");
                for(int i=0;i<210;i++) chemistry.Act(C.Drop,null);
                Check(chemistry.Endpoint && chemistry.PH>8.2f,"Pink endpoint after equivalence with indicator");
                Capture(chemistry.transform,-.79f,"Chemistry-Titration");
                T("TitrationReset"); Check(chemistry.Delivered==0&&!chemistry.Endpoint,"Titration resets");

                R("Pair"); R("AddA"); R("Mix");
                Check(chemistry.ProductMmol==0,"Mix requires both reactants");
                R("AddA"); R("AddB"); R("Mix");
                Close(chemistry.ProductMmol,.5f,.001f,"The limiting 5 mL portion yields 0.50 mmol");
                Check(chemistry.transform.Find("Calcium carbonate precipitate").gameObject.activeInHierarchy,"Visible precipitate");
                Capture(chemistry.transform,.79f,"Chemistry-Precipitation");
                R("ReactionReset"); Check(chemistry.ProductMmol==0,"Reaction resets");

                M("Slide"); M("Place"); Check(biology.MountedSlide==1,"Cheek slide mounted");
                M("FocusFar"); M("FocusFar"); M("FocusFar"); Check(biology.Focused,"Cheek slide in focus");
                M("Zoom"); Check(biology.Magnification==100&&!biology.Focused,"Zoom changes field and best focus");
                M("FocusFar"); M("PanRight"); M("PanUp");
                Check(biology.Focused&&biology.Pan.x>0&&biology.Pan.y>0,"Refocus and pan the mounted slide");
                Capture(biology.transform,-.79f,"Biology-Microscope");
                M("Slide"); M("Place"); Check(biology.MountedSlide==0,"Onion slide mounted");
                M("MicroscopeReset"); Check(biology.MountedSlide<0&&biology.Magnification==40,"Microscope resets");

                var model=biology.transform.Find("Interactive cell cutaways");
                var plant=model.Find("Plant cell schematic");
                Check(plant.childCount==9,"Plant schematic includes all nine structure groups");
                Press(plant.Find("Golgi apparatus"));
                Check(biology.SelectedStructure==6,"Mouse-free direct organelle selection");
                E("Isolate");
                Check(biology.Isolated&&plant.GetChild(6).gameObject.activeSelf&&!plant.GetChild(2).gameObject.activeSelf,
                    "Isolation hides unselected organelles");
                E("RotateRight");
                Close(Quaternion.Angle(model.localRotation,Quaternion.identity),30,.1f,"Rotate cell by 30 degrees");
                E("Isolate");
                Capture(biology.transform,.79f,"Biology-Cell");
                E("CellType");
                Check(!biology.Plant&&model.Find("Animal cell schematic").gameObject.activeSelf,"Switch to animal cell");
                E("CellReset"); Check(biology.Plant&&!biology.Isolated&&biology.SelectedStructure==0,"Cell viewer resets");
                Debug.Log("LIFE SCIENCE PLAY MODE PASSED");
                EditorApplication.Exit(0);
            }
            catch(Exception error)
            {
                Debug.LogException(error);
                EditorApplication.Exit(1);
            }
        }

        private static void Check(bool result,string detail)
        {
            if(!result) throw new InvalidOperationException(detail);
            Debug.Log("LIFE SCIENCE CHECK: " + detail);
        }

        private static void Close(float actual,float expected,float tolerance,string detail) =>
            Check(Mathf.Abs(actual-expected)<=tolerance,$"{detail}: {actual:F3}");

        private static void Capture(Transform bench,float x,string name)
        {
            string folder=Environment.GetEnvironmentVariable("SKILLSHARE_LIFE_SCREENSHOTS");
            if(string.IsNullOrEmpty(folder)) return;
            var camera=new GameObject("Lab verification camera").AddComponent<Camera>();
            camera.stereoTargetEye=StereoTargetEyeMask.None;
            camera.fieldOfView=53;
            camera.transform.position=bench.TransformPoint(new Vector3(x,1.65f,-2.57f));
            camera.transform.LookAt(bench.TransformPoint(new Vector3(x,.95f,-.14f)));
            var target=new RenderTexture(1440,900,24);
            target.Create();
            var request=new UniversalRenderPipeline.SingleCameraRequest{destination=target};
            RenderPipeline.SubmitRenderRequest(camera,request);
            RenderPipeline.SubmitRenderRequest(camera,request);
            var picture=new Texture2D(1440,900,TextureFormat.RGB24,false);
            var previous=RenderTexture.active;
            RenderTexture.active=target;
            picture.ReadPixels(new Rect(0,0,1440,900),0,0);
            picture.Apply();
            File.WriteAllBytes(Path.Combine(folder,name+".png"),picture.EncodeToPNG());
            RenderTexture.active=previous;
            Object.Destroy(picture);
            Object.Destroy(target);
            Object.Destroy(camera.gameObject);
        }
    }
}
