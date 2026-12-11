using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using UnityEngine.XR.Interaction.Toolkit.Interactors;

namespace SkillShareVR
{
    [RequireComponent(typeof(XRSimpleInteractable))]
    public sealed class LabExperimentControl : MonoBehaviour
    {
        [SerializeField] private ChemistryBench chemistry;
        [SerializeField] private BiologyBench biology;
        [SerializeField] private ChemistryBench.Operation chemistryOperation;
        [SerializeField] private BiologyBench.Operation biologyOperation;
        [SerializeField] private int organelle = -1;
        private const string ColorProperty = "_BaseColor";
        private MaterialPropertyBlock hover;
        [SerializeField] private Transform sliderKnob;
        [SerializeField] private TextMesh sliderReadout;
        private Transform sliderRay;

        public void ConfigureRateSlider(ChemistryBench bench, Transform knob, TextMesh readout)
        {
            chemistry = bench;
            sliderKnob = knob;
            sliderReadout = readout;
        }

        private void Update()
        {
            if (!sliderKnob) return;
            if (sliderRay)
            {
                var ray = new Ray(sliderRay.position, sliderRay.forward);
                var face = new Plane(transform.forward, transform.position);
                if (face.Raycast(ray, out float distance))
                {
                    float horizontal = transform.InverseTransformPoint(ray.GetPoint(distance)).x;
                    chemistry.SetFlowRate(Mathf.InverseLerp(-.46f, .46f, horizontal));
                }
            }
            var position = sliderKnob.localPosition;
            position.x = Mathf.Lerp(-.46f, .46f, Mathf.InverseLerp(.5f, 4f, chemistry.FlowRate));
            sliderKnob.localPosition = position;
            sliderReadout.text = $"Rate {chemistry.FlowRate:F1} mL/s";
        }

        private void EndSelection(SelectExitEventArgs _) => sliderRay = null;

        public void Configure(ChemistryBench bench, ChemistryBench.Operation operation)
        {
            chemistry = bench;
            chemistryOperation = operation;
        }

        public void Configure(BiologyBench bench, BiologyBench.Operation operation)
        {
            biology = bench;
            biologyOperation = operation;
        }

        public void Configure(BiologyBench bench, int id)
        {
            biology = bench;
            organelle = id;
        }

        private void OnEnable()
        {
            var item = GetComponent<XRSimpleInteractable>();
            item.selectEntered.AddListener(Select);
            item.selectExited.AddListener(EndSelection);
            if (organelle >= 0) return;
            item.firstHoverEntered.AddListener(Aim);
            item.lastHoverExited.AddListener(ClearAim);
        }

        private void OnDisable()
        {
            var item = GetComponent<XRSimpleInteractable>();
            item.selectEntered.RemoveListener(Select);
            item.selectExited.RemoveListener(EndSelection);
            sliderRay = null;
            item.firstHoverEntered.RemoveListener(Aim);
            item.lastHoverExited.RemoveListener(ClearAim);
        }

        private void Aim(HoverEnterEventArgs _)
        {
            hover ??= new MaterialPropertyBlock();
            var renderer = GetComponent<MeshRenderer>();
            hover.SetColor(ColorProperty, Color.Lerp(renderer.sharedMaterial.GetColor(ColorProperty), Color.white, .45f));
            renderer.SetPropertyBlock(hover);
        }

        private void ClearAim(HoverExitEventArgs _) => GetComponent<MeshRenderer>().SetPropertyBlock(null);

        private void Select(SelectEnterEventArgs selection)
        {
            if (sliderKnob)
            {
                sliderRay = selection.interactorObject is XRRayInteractor ray
                    ? ray.rayOriginTransform : selection.interactorObject.transform;
            }
            else if (chemistry) chemistry.Act(chemistryOperation, selection.interactorObject.transform);
            else if (organelle >= 0) biology.SelectStructure(organelle);
            else biology.Act(biologyOperation);
            Debug.Log("Lab experiment selected: " + name);
        }
    }
}
