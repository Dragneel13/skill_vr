using System;
using System.Collections.Generic;
using SkillShareVR.Hybrid;
using UnityEngine;

namespace SkillShareVR
{
    public sealed class ClassroomSession : MonoBehaviour
    {
        [SerializeField] private string serverAddress = "http://127.0.0.1:8080";
        [SerializeField] private string participantName = "Quest participant";
        [SerializeField] private AnatomyDisplay display;
        [SerializeField] private Transform atlas;
        [SerializeField] private GameObject shell, muscles, skeleton;
        [SerializeField] private bool scienceLaboratory;

        private readonly Dictionary<string, AnatomyPart> parts = new Dictionary<string, AnatomyPart>();
        private RoomConnection connection;
        private Uri endpoint;
        private string token, memberId;
        private long revision = -1;
        private float retryAt, retryUntil;
        private Quaternion atlasBase;

        public string ServerAddress { get => serverAddress; set => serverAddress = value; }
        public string ParticipantName { get => participantName; set => participantName = value; }
        public string RoomId { get; private set; }
        public string Role { get; private set; }
        public string Status { get; private set; } = "Create a room or enter a room ID.";
        public AnatomyState State { get; private set; }
        public RoomPermissions Permissions { get; private set; }
        public Participant[] Participants { get; private set; } = Array.Empty<Participant>();
        public bool Connected => connection?.IsOpen == true && !string.IsNullOrEmpty(token) && revision >= 0;
        public bool Busy => connection != null || retryAt > 0;
        public bool IsScienceLaboratory => scienceLaboratory;
        public bool CanEdit => Connected && Permissions?.CanEdit(Role, memberId) == true;

        public void Configure(AnatomyDisplay anatomyDisplay, Transform model, GameObject bodyOutline,
            GameObject muscleLayer, GameObject skeletonLayer)
        {
            display = anatomyDisplay;
            atlas = model;
            shell = bodyOutline;
            muscles = muscleLayer;
            skeleton = skeletonLayer;
        }

        private void Start()
        {
            if (scienceLaboratory) return;
            atlasBase = atlas.localRotation;
            foreach (var part in atlas.GetComponentsInChildren<AnatomyPart>(true))
                parts.Add(part.PartId, part);
            display.SelectionRequested = part => SendAnatomy("selected", part.PartId);
        }

        public void ConfigureScience() => scienceLaboratory = true;

        public void Enter(bool teacher, string roomCode, string role = "vr-student")
        {
            if (Busy) return;
            string name = (participantName ?? "").Trim();
            string code = (roomCode ?? "").Trim().ToUpperInvariant();
            if (name.Length == 0 || (!teacher && code.Length != 10))
            {
                Status = "Enter a name and a ten-character room ID.";
                return;
            }

            try { endpoint = RoomProtocol.Endpoint(serverAddress ?? ""); }
            catch (Exception error) when (error is UriFormatException or ArgumentException)
            {
                Status = "Enter a valid classroom server URL.";
                return;
            }

            Begin(new RoomCommand {
                type = teacher ? "create" : "join", name = name, role = teacher ? null : role,
                room = teacher ? null : code, device = "vr",
                classroom = teacher && scienceLaboratory ? "science" : null,
                expectedClassroom = !teacher && scienceLaboratory ? "science" : null,
                classroomProtocol = scienceLaboratory ? 1 : 0
            });
        }

        private void Begin(RoomCommand request)
        {
            connection = new RoomConnection();
            Status = request.type == "resume" ? "Reconnecting…" : "Connecting…";
            _ = connection.ConnectAsync(endpoint, request);
        }

        public void Leave()
        {
            if (connection?.IsOpen == true)
                _ = connection.SendAsync(new RoomCommand { type = "leave" });
            else Clear("Left the classroom.");
        }

        public void SetPermission(string key, object value, string participant = null)
        {
            if (Connected && Role == "teacher")
                _ = connection.SendAsync(new RoomCommand { type = "permission", key = key, value = value, id = participant });
        }

        public void Remove(string id)
        {
            if (Connected && Role == "teacher" && id != memberId)
                _ = connection.SendAsync(new RoomCommand { type = "remove", id = id });
        }

        public void SendAnatomy(string key, object value)
        {
            if (CanEdit)
                _ = connection.SendAsync(new RoomCommand { type = "anatomy", key = key, value = value });
        }

        public void TurnOrgan(float step)
        {
            if (!CanEdit || State == null) return;
            float current = State.rotations?.ForOrgan(State.selected) ?? 0f;
            float angle = Mathf.Repeat(current + step + Mathf.PI, 2 * Mathf.PI) - Mathf.PI;
            _ = connection.SendAsync(new RoomCommand { type = "anatomy", key = "rotate", organ = State.selected, value = angle });
        }

        public void TurnAtlas(float step)
        {
            if (!CanEdit || State == null) return;
            float angle = Mathf.Repeat(State.yaw + step + Mathf.PI, 2 * Mathf.PI) - Mathf.PI;
            _ = connection.SendAsync(new RoomCommand { type = "anatomy", key = "view", yaw = angle, tilt = State.tilt });
        }

        private void Update()
        {
            while (connection != null && connection.TryRead(out var message))
            {
                switch (message.type)
                {
                    case "joined":
                        RoomId = message.room;
                        Role = message.role;
                        memberId = message.id;
                        token = message.token;
                        revision = -1;
                        retryUntil = 0;
                        Status = "Connected";
                        break;
                    case "snapshot":
                        if (message.revision >= revision && message.permissions != null &&
                            (scienceLaboratory || message.state != null))
                        {
                            revision = message.revision;
                            Participants = message.participants ?? Array.Empty<Participant>();
                            Permissions = message.permissions;
                            if (!scienceLaboratory) Apply(message.state);
                        }
                        break;
                    case "error":
                        if (string.IsNullOrEmpty(token)) Clear(message.message);
                        else Status = message.message;
                        break;
                    case "ended":
                        Clear(message.reason);
                        break;
                    case "transport-error":
                        Status = message.message;
                        break;
                    case "transport-closed":
                        connection.Dispose();
                        connection = null;
                        revision = -1;
                        if (!string.IsNullOrEmpty(token))
                        {
                            if (retryUntil == 0) retryUntil = Time.unscaledTime + 55;
                            retryAt = Time.unscaledTime + 1;
                            Status = "Connection lost. Reconnecting…";
                        }
                        else if (Status == "Connecting…") Status = "Connection closed.";
                        break;
                }
            }

            if (retryAt > 0 && Time.unscaledTime >= retryAt)
            {
                retryAt = 0;
                if (Time.unscaledTime >= retryUntil) Clear("Reconnect window expired.");
                else Begin(new RoomCommand { type = "resume", room = RoomId, token = token });
            }
        }

        private void Apply(AnatomyState state)
        {
            State = state;
            atlas.localRotation = atlasBase * Quaternion.AngleAxis(state.tilt * Mathf.Rad2Deg, Vector3.right) *
                Quaternion.AngleAxis(-state.yaw * Mathf.Rad2Deg, Vector3.up);
            shell.SetActive(state.shell && !state.isolate);
            muscles.SetActive(state.muscles && !state.isolate);
            skeleton.SetActive(state.bones && !state.isolate);
            foreach (var pair in parts)
            {
                float radians = state.rotations?.ForOrgan(pair.Key) ?? 0f;
                pair.Value.SetAtlasRotation(-radians * Mathf.Rad2Deg);
                pair.Value.gameObject.SetActive(!state.isolate || pair.Key == state.selected);
            }
            parts.TryGetValue(state.selected ?? "", out var selected);
            display.ApplySelection(selected, state.highlight);
        }

        private void Clear(string reason)
        {
            connection?.Dispose();
            connection = null;
            token = memberId = RoomId = Role = null;
            revision = -1;
            retryAt = retryUntil = 0;
            Permissions = null;
            Participants = Array.Empty<Participant>();
            Status = reason;
        }

        private void OnDestroy() => connection?.Dispose();
    }
}
