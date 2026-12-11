using System;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;

namespace SkillShareVR.Hybrid
{
    [DataContract]
    public sealed class RoomCommand
    {
        [DataMember] public string type;
        [DataMember(EmitDefaultValue = false)] public string room, token, name, role, device, key, organ, id;
        [DataMember(EmitDefaultValue = false)] public string classroom, expectedClassroom;
        [DataMember(EmitDefaultValue = false)] public int classroomProtocol;
        [DataMember] public object value;
        [DataMember(EmitDefaultValue = false)] public float? yaw, tilt;
    }

    [DataContract]
    public sealed class RoomMessage
    {
        [DataMember] public string type, room, token, id, role, message, reason;
        [DataMember] public long revision;
        [DataMember] public AnatomyState state;
        [DataMember] public RoomPermissions permissions;
        [DataMember] public Participant[] participants;
    }

    [DataContract]
    public sealed class AnatomyState
    {
        [DataMember] public string selected;
        [DataMember] public bool highlight, shell, muscles, bones, isolate;
        [DataMember] public float yaw, tilt;
        [DataMember] public OrganRotations rotations;
    }

    // The server sends rotations as an object keyed by organ ID. Decode the
    // supported keys as fields to avoid IL2CPP's simple-dictionary reader.
    [DataContract]
    public sealed class OrganRotations
    {
        [DataMember] public float brain, lungs, heart, liver, stomach, kidneys, intestines;

        public float ForOrgan(string id) => id switch
        {
            "brain" => brain,
            "lungs" => lungs,
            "heart" => heart,
            "liver" => liver,
            "stomach" => stomach,
            "kidneys" => kidneys,
            "intestines" => intestines,
            _ => 0f
        };
    }

    [DataContract]
    public sealed class RoomPermissions
    {
        [DataMember] public bool students, observerMic;
        [DataMember] public string controller;

        public bool CanEdit(string role, string id) =>
            role == "teacher" || (role == "vr-student" && students &&
            (string.IsNullOrEmpty(controller) || controller == id));
    }

    [DataContract]
    public sealed class Participant
    {
        [DataMember] public string id, name, role, device;
        [DataMember] public bool online, muted, speaking;
    }

    public static class RoomProtocol
    {
        private static DataContractJsonSerializer Serializer(Type type) =>
            new DataContractJsonSerializer(type, new DataContractJsonSerializerSettings { UseSimpleDictionaryFormat = true });

        public static Uri Endpoint(string address)
        {
            var uri = new Uri(address.Trim(), UriKind.Absolute);
            string scheme = uri.Scheme switch
            {
                "http" or "ws" => "ws",
                "https" or "wss" => "wss",
                _ => throw new ArgumentException("Use an HTTP(S) or WS(S) classroom URL.")
            };
            if (!string.IsNullOrEmpty(uri.UserInfo) || string.IsNullOrWhiteSpace(uri.Host))
                throw new ArgumentException("Use a classroom URL without credentials.");

            return new UriBuilder(uri) { Scheme = scheme, Port = uri.Port, Path = "/classroom", Query = "", Fragment = "" }.Uri;
        }

        public static string Origin(Uri endpoint) =>
            new UriBuilder(endpoint) { Scheme = endpoint.Scheme == "wss" ? "https" : "http", Port = endpoint.Port }
                .Uri.GetLeftPart(UriPartial.Authority);

        public static byte[] Encode(RoomCommand value)
        {
            using var stream = new MemoryStream();
            Serializer(typeof(RoomCommand)).WriteObject(stream, value);
            return stream.ToArray();
        }

        public static RoomMessage Decode(Stream stream) =>
            (RoomMessage)Serializer(typeof(RoomMessage)).ReadObject(stream);
    }
}
