using System;
using UnityEngine;

namespace SkillShareVR
{
    public sealed class AnatomyDisplay : MonoBehaviour
    {
        [SerializeField] private TextMesh label;

        public AnatomyPart SelectedPart { get; private set; }
        public event Action<AnatomyPart> SelectionChanged;
        public Action<AnatomyPart> SelectionRequested { get; set; }

        public void Configure(TextMesh statusLabel) => label = statusLabel;

        public void RequestSelection(AnatomyPart part)
        {
            if (SelectionRequested != null) SelectionRequested(part);
            else ApplySelection(part, true);
        }

        public void ApplySelection(AnatomyPart part, bool highlight)
        {
            if (part == SelectedPart)
            {
                if (part != null) part.SetHighlighted(highlight);
                return;
            }

            if (SelectedPart != null)
                SelectedPart.SetHighlighted(false);

            SelectedPart = part;
            if (part != null)
                part.SetHighlighted(highlight);

            label.text = part != null ? part.DisplayName : "Point and press trigger";
            SelectionChanged?.Invoke(part);
        }
    }
}
