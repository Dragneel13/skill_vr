using System.Collections.Generic;
using UnityEngine;
using UnityEngine.XR;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using UnityEngine.XR.Interaction.Toolkit.Interactors;

namespace SkillShareVR
{
    [RequireComponent(typeof(XRRayInteractor), typeof(LineRenderer))]
    public sealed class ClassroomHand : MonoBehaviour
    {
        [SerializeField] private XRNode node;
        [SerializeField] private Renderer controllerModel;
        [SerializeField] private XRDirectInteractor direct;

        public Vector2 Stick { get; private set; }

        private XRRayInteractor ray;
        private LineRenderer line;
        private bool tracked;
        private bool triggerHeld;
        private readonly List<IXRInteractable> targets = new();

        public void Configure(XRNode handNode, Renderer model, XRDirectInteractor directInteractor)
        {
            node = handNode;
            controllerModel = model;
            direct = directInteractor;
        }

        private void Awake()
        {
            ray = GetComponent<XRRayInteractor>();
            line = GetComponent<LineRenderer>();
        }

        public void RefreshPose()
        {
            var device = InputDevices.GetDeviceAtXRNode(node);
            tracked = device.TryGetFeatureValue(CommonUsages.isTracked, out bool available) && available;

            if (tracked && device.TryGetFeatureValue(CommonUsages.devicePosition, out var position) &&
                device.TryGetFeatureValue(CommonUsages.deviceRotation, out var rotation))
            {
                transform.SetLocalPositionAndRotation(position, rotation);
            }
        }

        public void RefreshStick()
        {
            var device = InputDevices.GetDeviceAtXRNode(node);
            Stick = tracked && device.TryGetFeatureValue(CommonUsages.primary2DAxis, out var stick) &&
                stick.magnitude > 0.18f ? stick : Vector2.zero;
        }

        private void LateUpdate()
        {
            var device = InputDevices.GetDeviceAtXRNode(node);
            bool pressed = tracked && device.TryGetFeatureValue(CommonUsages.triggerButton, out bool trigger) && trigger;

            controllerModel.enabled = tracked;
            line.enabled = tracked;
            bool hitTarget = ray.TryGetCurrent3DRaycastHit(out var hit);
            line.SetPosition(0, transform.position);
            line.SetPosition(1, hitTarget ? hit.point : transform.position + transform.forward * ray.maxRaycastDistance);

            if (pressed && !triggerHeld && !TrySelect(direct))
                TrySelect(ray);

            triggerHeld = pressed;
        }

        private bool TrySelect(XRBaseInteractor interactor)
        {
            interactor.GetValidTargets(targets);
            foreach (var target in targets)
            {
                if (target is not XRSimpleInteractable selectable ||
                    !interactor.interactionManager.IsSelectPossible(interactor, selectable))
                    continue;

                interactor.StartManualInteraction((IXRSelectInteractable)selectable);
                interactor.EndManualInteraction();
                return true;
            }

            return false;
        }

    }
}
