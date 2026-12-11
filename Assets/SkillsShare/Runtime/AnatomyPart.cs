using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;

namespace SkillShareVR
{
    [RequireComponent(typeof(XRSimpleInteractable), typeof(MeshRenderer))]
    public sealed class AnatomyPart : MonoBehaviour
    {
        [SerializeField] private string partId;
        [SerializeField] private string displayName;
        [SerializeField] private Material highlightedMaterial;
        [SerializeField] private AnatomyDisplay display;

        public string PartId => partId;
        public string DisplayName => displayName;

        private XRSimpleInteractable interactable;
        private MeshRenderer meshRenderer;
        private Material defaultMaterial;

        public void Configure(string id, string label, Material highlight, AnatomyDisplay target)
        {
            partId = id;
            displayName = label;
            highlightedMaterial = highlight;
            display = target;
        }

        private void Awake()
        {
            interactable = GetComponent<XRSimpleInteractable>();
            meshRenderer = GetComponent<MeshRenderer>();
            defaultMaterial = meshRenderer.sharedMaterial;
        }

        private void OnEnable() => interactable.selectEntered.AddListener(OnSelected);
        private void OnDisable() => interactable.selectEntered.RemoveListener(OnSelected);

        private void OnSelected(SelectEnterEventArgs args) => display.RequestSelection(this);

        internal void SetAtlasRotation(float degrees)
        {
            var center = GetComponent<MeshFilter>().sharedMesh.bounds.center;
            var rotation = Quaternion.AngleAxis(degrees, Vector3.up);
            transform.localRotation = rotation;
            transform.localPosition = center - rotation * center;
        }

        internal void SetHighlighted(bool highlighted)
        {
            meshRenderer.sharedMaterial = highlighted ? highlightedMaterial : defaultMaterial;
        }
    }
}
