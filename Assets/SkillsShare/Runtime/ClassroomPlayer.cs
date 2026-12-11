using Unity.XR.CoreUtils;
using UnityEngine;
using UnityEngine.XR;

namespace SkillShareVR
{
    [DefaultExecutionOrder(-100)]
    [RequireComponent(typeof(XROrigin), typeof(CharacterController))]
    public sealed class ClassroomPlayer : MonoBehaviour
    {
        [SerializeField] private Transform head;
        [SerializeField] private ClassroomHand leftHand;
        [SerializeField] private ClassroomHand rightHand;
        [SerializeField] private float moveSpeed = 1.4f;
        [SerializeField] private float turnAngle = 30f;

        public Transform Head => head;
        public Transform LeftHand => leftHand.transform;
        public Transform RightHand => rightHand.transform;

        private CharacterController capsule;
        private bool turnLatched;

        public void Configure(Transform cameraAnchor, ClassroomHand left, ClassroomHand right)
        {
            head = cameraAnchor;
            leftHand = left;
            rightHand = right;
        }

        private void Awake() => capsule = GetComponent<CharacterController>();

        private void OnEnable() => Application.onBeforeRender += RefreshPoses;
        private void OnDisable() => Application.onBeforeRender -= RefreshPoses;

        private void Update()
        {
            RefreshPoses();
            leftHand.RefreshStick();
            rightHand.RefreshStick();
            var headset = InputDevices.GetDeviceAtXRNode(XRNode.Head);
            if (!headset.TryGetFeatureValue(CommonUsages.isTracked, out bool tracked) || !tracked)
                return;

            Vector3 localHead = transform.InverseTransformPoint(head.position);
            capsule.height = Mathf.Clamp(localHead.y + 0.15f, 0.5f, 2.3f);
            capsule.center = new Vector3(localHead.x, capsule.height * 0.5f, localHead.z);

            float turn = rightHand.Stick.x;
            if (!turnLatched && Mathf.Abs(turn) >= 0.7f)
            {
                Vector3 pivot = head.position;
                transform.RotateAround(pivot, Vector3.up, Mathf.Sign(turn) * turnAngle);
                turnLatched = true;
            }
            else if (Mathf.Abs(turn) < 0.3f)
            {
                turnLatched = false;
            }

            Vector2 move = Vector2.ClampMagnitude(leftHand.Stick, 1f);
            Vector3 forward = Vector3.ProjectOnPlane(head.forward, Vector3.up).normalized;
            Vector3 right = Vector3.Cross(Vector3.up, forward);
            capsule.Move(((forward * move.y + right * move.x) * moveSpeed + Vector3.down * 2f) * Time.deltaTime);
        }

        private void RefreshPoses()
        {
            var headset = InputDevices.GetDeviceAtXRNode(XRNode.Head);
            if (headset.TryGetFeatureValue(CommonUsages.centerEyePosition, out var position))
                head.localPosition = position;
            if (headset.TryGetFeatureValue(CommonUsages.centerEyeRotation, out var rotation))
                head.localRotation = rotation;

            leftHand.RefreshPose();
            rightHand.RefreshPose();
        }
    }
}
