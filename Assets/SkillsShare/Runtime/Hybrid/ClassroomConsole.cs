using System;
using System.Linq;
using SkillShareVR.Hybrid;
using UnityEngine;
using UnityEngine.XR;
using UnityEngine.XR.Interaction.Toolkit;
using UnityEngine.XR.Interaction.Toolkit.Interactables;
using UnityEngine.SceneManagement;

namespace SkillShareVR
{
    public sealed class ClassroomConsole : MonoBehaviour
    {
        [SerializeField] private ClassroomSession session;
        [SerializeField] private XRInteractionManager interactionManager;
        [SerializeField] private Material panelMaterial;

        private string code = "";
        private int cursor, paintedCursor = -1;
        private Participant[] paintedRoster;
        private TextMesh header, statusLabel, roster;
        private GameObject lobby, controls, moderation;
        private const float Step = Mathf.PI / 4;

        public void Configure(ClassroomSession room, XRInteractionManager manager, Material material)
        {
            session = room;
            interactionManager = manager;
            panelMaterial = material;
        }

        private void Start()
        {
            header = Label(transform, "Room code", new Vector3(0, 0.61f, -0.027f), 0.020f);
            statusLabel = Label(transform, "Room status", new Vector3(0, 0.46f, -0.027f), 0.014f);
            roster = Label(transform, "Participants", new Vector3(0, -0.59f, -0.027f), 0.014f);
            roster.anchor = TextAnchor.UpperCenter;
            lobby = new GameObject("Join panel");
            lobby.transform.SetParent(transform, false);
            const string keys = "0123456789ABCDEF";
            for (int index = 0; index < keys.Length; index++)
            {
                char digit = keys[index];
                Key(lobby.transform, index % 4, index / 4, digit.ToString(), () =>
                {
                    if (code.Length < 10) code += digit;
                });
            }
            Key(lobby.transform, 0, 4, "Delete", () => { if (code.Length > 0) code = code.Substring(0, code.Length - 1); });
            Key(lobby.transform, 1, 4, "Join VR", () => session.Enter(false, code));
            Key(lobby.transform, 2, 4, "Observe", () => session.Enter(false, code, "observer"));
            Key(lobby.transform, 3, 4, "Teach", () => session.Enter(true, code));
            Key(lobby.transform, 1, 5, session.IsScienceLaboratory ? "Anatomy" : "Science", SwitchClassroom);

            controls = new GameObject("Classroom controls");
            controls.transform.SetParent(transform, false);
            if (session.IsScienceLaboratory)
            {
                Key(controls.transform, 1, 0, "Leave / end", session.Leave);
                moderation = new GameObject("Teacher controls");
                moderation.transform.SetParent(controls.transform, false);
                Key(moderation.transform, 2, 0, "Student edits", () =>
                    session.SetPermission("students", session.Permissions?.students != true));
                return;
            }
            Key(controls.transform, 0, 0, "Outline", () => ToggleAnatomy("shell", state => state.shell));
            Key(controls.transform, 1, 0, "Muscles", () => ToggleAnatomy("muscles", state => state.muscles));
            Key(controls.transform, 2, 0, "Skeleton", () => ToggleAnatomy("bones", state => state.bones));
            Key(controls.transform, 3, 0, "Isolate", () => ToggleAnatomy("isolate", state => state.isolate));
            Key(controls.transform, 0, 1, "Highlight", () => ToggleAnatomy("highlight", state => state.highlight));
            Key(controls.transform, 1, 1, "Organ left", () => session.TurnOrgan(-Step));
            Key(controls.transform, 2, 1, "Organ right", () => session.TurnOrgan(Step));
            Key(controls.transform, 3, 1, "Leave / end", session.Leave);
            Key(controls.transform, 0, 2, "Atlas left", () => session.TurnAtlas(-Step));
            Key(controls.transform, 1, 2, "Atlas right", () => session.TurnAtlas(Step));
            moderation = new GameObject("Teacher controls");
            moderation.transform.SetParent(controls.transform, false);
            Key(moderation.transform, 2, 2, "Student edits", () => session.SetPermission("students", session.Permissions?.students != true));
            Key(moderation.transform, 3, 2, "Observer mic", () => session.SetPermission("observerMic", session.Permissions?.observerMic != true));
            Key(moderation.transform, 0, 3, "Next person", () => cursor++);
            Key(moderation.transform, 1, 3, "Grant control", GrantControl);
            Key(moderation.transform, 2, 3, "Mute toggle", () =>
            {
                var item = Target();
                if (item != null) session.SetPermission("mute", !item.muted, item.id);
            });
            Key(moderation.transform, 3, 3, "Remove", () =>
            {
                var item = Target();
                if (item != null) session.Remove(item.id);
            });
        }

        private void SwitchClassroom()
        {
            if (session.Busy) return;
            string scene = session.IsScienceLaboratory ? "AnatomyClassroom" : "ScienceLaboratory";
            if (Application.CanStreamedLevelBeLoaded(scene)) SceneManager.LoadScene(scene);
        }

        private Participant Target()
        {
            if (session.Role != "teacher") return null;
            var members = session.Participants.Where(member => member.role != "teacher").ToArray();
            return members.Length == 0 ? null : members[cursor % members.Length];
        }

        private void GrantControl()
        {
            var target = Target();
            if (target != null && target.role.EndsWith("-student", StringComparison.Ordinal))
                session.SetPermission("controller", session.Permissions?.controller == target.id ? null : target.id);
        }

        private void ToggleAnatomy(string key, Func<AnatomyState, bool> current)
        {
            if (session.State != null) session.SendAnatomy(key, !current(session.State));
        }

        private void Update()
        {
            bool joined = session.RoomId != null;
            lobby.SetActive(!joined);
            controls.SetActive(joined);
            moderation.SetActive(session.Role == "teacher");
            string title = joined ? $"Room {session.RoomId} · {session.Role}" : $"Room ID  {code}";
            FitLabel(header, title, 1.18f, 0.10f);
            FitLabel(statusLabel, session.Status, 1.18f, 0.085f);
            if (ReferenceEquals(paintedRoster, session.Participants) && paintedCursor == cursor) return;
            paintedRoster = session.Participants;
            paintedCursor = cursor;
            var target = Target();
            FitLabel(roster, joined ? string.Join("\n", session.Participants.Select(person =>
                (person == target ? "› " : "") + person.name + " · " + person.role +
                (person.online ? "" : " · reconnecting") + (person.muted ? " · muted" : ""))) : "",
                1.18f, 0.70f);
        }

        private void Key(Transform parent, int x, int row, string caption, Action activate)
        {
            var key = GameObject.CreatePrimitive(PrimitiveType.Cube);
            key.name = caption;
            key.transform.SetParent(parent, false);
            key.transform.localPosition = new Vector3((x - 1.5f) * 0.31f, 0.25f - row * 0.16f, 0);
            key.transform.localScale = new Vector3(0.29f, 0.145f, 0.045f);
            key.GetComponent<MeshRenderer>().sharedMaterial = panelMaterial;
            var interactable = key.AddComponent<XRSimpleInteractable>();
            interactable.interactionManager = interactionManager;
            interactable.selectEntered.AddListener(_ => activate());
            var label = Label(parent, caption, key.transform.localPosition + Vector3.back * 0.028f, 0.014f);
            FitLabel(label, caption, 0.25f, 0.10f);
        }

        private static void FitLabel(TextMesh label, string text, float width, float height)
        {
            if (label.text == text) return;
            label.text = text;
            var size = label.GetComponent<MeshRenderer>().localBounds.size;
            float fit = Mathf.Max(1f, size.x / width, size.y / height);
            label.transform.localScale = Vector3.one / fit;
        }

        private static TextMesh Label(Transform parent, string name, Vector3 position, float size)
        {
            var label = new GameObject(name).AddComponent<TextMesh>();
            label.transform.SetParent(parent, false);
            label.transform.localPosition = position;
            label.font = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            label.GetComponent<MeshRenderer>().sharedMaterial = label.font.material;
            label.characterSize = size;
            label.fontSize = 48;
            label.anchor = TextAnchor.MiddleCenter;
            label.alignment = TextAlignment.Center;
            label.color = Color.white;
            return label;
        }

#if !UNITY_ANDROID || UNITY_EDITOR
        private void OnGUI()
        {
            if (XRSettings.isDeviceActive) return;
            GUILayout.BeginArea(new Rect(12, 12, 320, Mathf.Min(Screen.height - 24, 530)), GUI.skin.box);
            GUILayout.Label(session.Status);
            if (session.RoomId == null)
            {
                session.ServerAddress = GUILayout.TextField(session.ServerAddress, 160);
                session.ParticipantName = GUILayout.TextField(session.ParticipantName, 40);
                code = GUILayout.TextField(code, 10);
                GUI.enabled = !session.Busy;
                if (GUILayout.Button("Create as Unity teacher")) session.Enter(true, code);
                if (GUILayout.Button("Join as VR student")) session.Enter(false, code);
                if (GUILayout.Button("Join as observer")) session.Enter(false, code, "observer");
                if (GUILayout.Button(session.IsScienceLaboratory ? "Open Anatomy Classroom" : "Open Science Laboratory"))
                    SwitchClassroom();
                GUI.enabled = true;
            }
            else
            {
                GUILayout.Label(header.text);
                GUILayout.Label(roster.text);
                if (session.CanEdit && session.State != null)
                {
                    foreach (string organ in new[] { "brain", "lungs", "heart", "liver", "stomach", "kidneys", "intestines" })
                        if (GUILayout.Button(organ)) session.SendAnatomy("selected", organ);
                    if (GUILayout.Button("Rotate selected")) session.TurnOrgan(Step);
                }
                if (GUILayout.Button("Leave / end session")) session.Leave();
            }
            GUILayout.EndArea();
        }
#endif
    }
}
