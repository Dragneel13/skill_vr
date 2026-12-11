using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit.Interactables;

namespace SkillShareVR
{
    [RequireComponent(typeof(XRSimpleInteractable))]
    public sealed class ScienceStation : MonoBehaviour
    {
        [SerializeField] private string stationName;
        [SerializeField] private string description;
        [SerializeField] private TextMesh display;
        [SerializeField] private TextMesh localDisplay;
        private static readonly int BaseColor = Shader.PropertyToID("_BaseColor");
        private MaterialPropertyBlock highlight;
        public string Description => description;

        public void Configure(string title, string text, TextMesh target)
        {
            stationName = title;
            description = text;
            display = target;
        }

        public void SetLocalDisplay(TextMesh target) => localDisplay = target;

        private void OnEnable()
        {
            var interactable = GetComponent<XRSimpleInteractable>();
            interactable.selectEntered.AddListener(Inspect);
            interactable.firstHoverEntered.AddListener(OnAim);
            interactable.lastHoverExited.AddListener(OnAimExit);
        }

        private void OnDisable()
        {
            var interactable = GetComponent<XRSimpleInteractable>();
            interactable.selectEntered.RemoveListener(Inspect);
            interactable.firstHoverEntered.RemoveListener(OnAim);
            interactable.lastHoverExited.RemoveListener(OnAimExit);
        }

        private void OnAim(UnityEngine.XR.Interaction.Toolkit.HoverEnterEventArgs _)
        {
            highlight ??= new MaterialPropertyBlock();
            var renderer = GetComponent<MeshRenderer>();
            highlight.SetColor(BaseColor, Color.Lerp(renderer.sharedMaterial.GetColor(BaseColor), Color.white, 0.45f));
            renderer.SetPropertyBlock(highlight);
        }

        private void OnAimExit(UnityEngine.XR.Interaction.Toolkit.HoverExitEventArgs _) =>
            GetComponent<MeshRenderer>().SetPropertyBlock(null);

        private void Inspect(UnityEngine.XR.Interaction.Toolkit.SelectEnterEventArgs _)
        {
            display.text = description;
            if (localDisplay) localDisplay.transform.parent.gameObject.SetActive(true);
            Debug.Log("Science station inspected: " + stationName);
        }
    }
}
