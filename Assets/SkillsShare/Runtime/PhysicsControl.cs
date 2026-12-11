using UnityEngine;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;

namespace SkillShareVR
{
    [RequireComponent(typeof(XRSimpleInteractable), typeof(MeshRenderer))]
    public sealed class PhysicsControl : MonoBehaviour
    {
        public enum Operation
        {
            RunStop, LengthLess, LengthMore, ReleaseLess, ReleaseMore, Restart, PendulumReset,
            Mode, Beam, BeamLeft, BeamRight, MirrorLeft, MirrorRight, OpticsReset
        }

        [SerializeField] private PhysicsBench bench;
        [SerializeField] private Operation operation;
        private static readonly int BaseColor = Shader.PropertyToID("_BaseColor");
        private MaterialPropertyBlock hover;

        public void Configure(PhysicsBench target, Operation action)
        {
            bench = target;
            operation = action;
        }

        private void OnEnable()
        {
            var item = GetComponent<XRSimpleInteractable>();
            item.selectEntered.AddListener(Select);
            item.firstHoverEntered.AddListener(Aim);
            item.lastHoverExited.AddListener(ClearAim);
        }

        private void OnDisable()
        {
            var item = GetComponent<XRSimpleInteractable>();
            item.selectEntered.RemoveListener(Select);
            item.firstHoverEntered.RemoveListener(Aim);
            item.lastHoverExited.RemoveListener(ClearAim);
        }

        private void Aim(HoverEnterEventArgs _)
        {
            hover ??= new MaterialPropertyBlock();
            var renderer = GetComponent<MeshRenderer>();
            hover.SetColor(BaseColor, Color.Lerp(renderer.sharedMaterial.GetColor(BaseColor), Color.white, .45f));
            renderer.SetPropertyBlock(hover);
        }

        private void ClearAim(HoverExitEventArgs _) => GetComponent<MeshRenderer>().SetPropertyBlock(null);

        private void Select(SelectEnterEventArgs _)
        {
            switch (operation)
            {
                case Operation.RunStop: bench.TogglePendulum(); break;
                case Operation.LengthLess: bench.ChangeLength(-1); break;
                case Operation.LengthMore: bench.ChangeLength(1); break;
                case Operation.ReleaseLess: bench.ChangeReleaseAngle(-1); break;
                case Operation.ReleaseMore: bench.ChangeReleaseAngle(1); break;
                case Operation.Restart: bench.RestartPendulum(); break;
                case Operation.PendulumReset: bench.ResetPendulum(); break;
                case Operation.Mode: bench.ToggleMode(); break;
                case Operation.Beam: bench.ToggleBeam(); break;
                case Operation.BeamLeft: bench.ChangeBeam(-1); break;
                case Operation.BeamRight: bench.ChangeBeam(1); break;
                case Operation.MirrorLeft: bench.ChangeMirror(-1); break;
                case Operation.MirrorRight: bench.ChangeMirror(1); break;
                case Operation.OpticsReset: bench.ResetOptics(); break;
            }
            Debug.Log("Physics control selected: " + operation);
        }
    }
}

