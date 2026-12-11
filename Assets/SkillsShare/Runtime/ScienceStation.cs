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

        public void Configure(string title, string text, TextMesh target)
        {
            stationName = title;
            description = text;
            display = target;
        }

        private void OnEnable() => GetComponent<XRSimpleInteractable>().selectEntered.AddListener(Inspect);
        private void OnDisable() => GetComponent<XRSimpleInteractable>().selectEntered.RemoveListener(Inspect);

        private void Inspect(UnityEngine.XR.Interaction.Toolkit.SelectEnterEventArgs _) =>
            display.text = description;
    }
}
