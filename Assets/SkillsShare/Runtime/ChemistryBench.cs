using System;
using UnityEngine;

namespace SkillShareVR
{
    public sealed class ChemistryBench : MonoBehaviour
    {
        public enum Operation { Acid, Base, Dock, Indicator, Flow, Drop, TitrationReset, Pair, AddA, AddB, Mix, ReactionReset }
        private const float SampleMl = 20f;
        private const float CapacityMl = 50f;
        private const string ColorProperty = "_BaseColor";
        [SerializeField] private Transform burette, liquid, reactionLiquid;
        [SerializeField] private GameObject drip, precipitate;
        [SerializeField] private TextMesh titration, reaction;
        private MaterialPropertyBlock tint;
        private Vector3 burettePosition;
        private Quaternion buretteRotation;
        private Vector3 liquidScale;
        private Transform hand;
        private int acid, alkali, pair, aMl, bMl;
        private bool docked = true;
        private bool flow, indicator, mixed;

        public float Delivered { get; private set; }
        public float EquivalenceMl => SampleMl * AcidMolarity / BaseMolarity;
        public float PH => CalculatePH(AcidMolarity * SampleMl, BaseMolarity * Delivered, SampleMl + Delivered);
        public bool Endpoint => indicator && PH >= 8.2f;
        public float ProductMmol => mixed ? Mathf.Min(aMl, bMl) * .10f : 0;
        public bool Flowing => flow;
        public float FlowRate { get; private set; } = 2f;
        public void SetFlowRate(float fraction) => FlowRate = Mathf.Lerp(.5f, 4f, fraction);
        public bool Docked => docked;
        private float AcidMolarity => acid == 0 ? .1f : .15f;
        private float BaseMolarity => alkali == 0 ? .1f : .2f;

        public void Configure(Transform instrument, Transform flaskLiquid, Transform beakerLiquid, GameObject drops,
            GameObject solid, TextMesh titrationDisplay, TextMesh reactionDisplay)
        {
            burette = instrument;
            liquid = flaskLiquid;
            reactionLiquid = beakerLiquid;
            drip = drops;
            precipitate = solid;
            titration = titrationDisplay;
            reaction = reactionDisplay;
        }

        private void Awake()
        {
            tint = new MaterialPropertyBlock();
            burettePosition = burette.localPosition;
            buretteRotation = burette.localRotation;
            liquidScale = liquid.localScale;
            Refresh();
        }

        private void Update()
        {
            if (hand)
            {
                burette.position = hand.TransformPoint(new Vector3(.07f, .05f, .35f));
                burette.rotation = Quaternion.Euler(0, hand.eulerAngles.y, 0);
            }
            if (!flow) return;
            Dispense(Time.deltaTime * FlowRate);
            if (flow)
            {
                var position = drip.transform.localPosition;
                position.y = Mathf.Lerp(1.44f, 1.09f, Mathf.Repeat(Time.time * 4f, 1f));
                drip.transform.localPosition = position;
            }
        }

        public static float CalculatePH(float acidMmol, float baseMmol, float totalMl)
        {
            double excess = (acidMmol - baseMmol) / totalMl;
            // Solve charge balance with water autoionization, avoiding a singularity at equivalence.
            double sum = Math.Sqrt(excess * excess + 4e-14);
            double hydrogen = excess >= 0 ? (excess + sum) / 2 : 2e-14 / (sum - excess);
            return (float)-Math.Log10(hydrogen);
        }

        public void Act(Operation operation, Transform controller)
        {
            switch (operation)
            {
                case Operation.Acid: if (Delivered == 0) acid = 1 - acid; break;
                case Operation.Base: if (Delivered == 0) alkali = 1 - alkali; break;
                case Operation.Dock:
                    flow = false;
                    if (hand || !controller)
                    {
                        hand = null;
                        burette.SetLocalPositionAndRotation(burettePosition, buretteRotation);
                        docked = true;
                    }
                    else { hand = controller; docked = false; }
                    break;
                case Operation.Indicator: indicator = !indicator; break;
                case Operation.Flow: if (docked && Delivered < CapacityMl) flow = !flow; break;
                case Operation.Drop: if (docked) Dispense(.10f); break;
                case Operation.TitrationReset:
                    flow = indicator = false;
                    docked = true;
                    hand = null;
                    burette.SetLocalPositionAndRotation(burettePosition, buretteRotation);
                    acid = alkali = 0;
                    FlowRate = 2f;
                    Delivered = 0;
                    break;
                case Operation.Pair: pair = 1 - pair; aMl = bMl = 0; mixed = false; break;
                case Operation.AddA: if (!mixed) aMl = Mathf.Min(25, aMl + 5); break;
                case Operation.AddB: if (!mixed) bMl = Mathf.Min(25, bMl + 5); break;
                case Operation.Mix: if (aMl > 0 && bMl > 0) mixed = true; break;
                case Operation.ReactionReset: aMl = bMl = 0; mixed = false; break;
            }
            Refresh();
        }

        private void Dispense(float volume)
        {
            Delivered = Mathf.Min(CapacityMl, Delivered + volume);
            if (Delivered >= CapacityMl) flow = false;
            Refresh();
        }

        private void Refresh()
        {
            float ph = PH;
            float pink = indicator ? Mathf.InverseLerp(8.2f, 10f, ph) : 0;
            Paint(liquid, Color.Lerp(new Color(.67f,.87f,.94f), new Color(.98f,.13f,.64f), pink));
            var scale = liquidScale;
            scale.y *= 1 + Delivered / 65f;
            liquid.localScale = scale;
            drip.SetActive(flow);
            titration.text = $"{(acid == 0 ? "HCl" : "HNO3")} {AcidMolarity:F2} M / {(alkali == 0 ? "NaOH" : "KOH")} {BaseMolarity:F2} M\n" +
                $"pH {ph:F2}   Added {Delivered:F2} mL / Eq {EquivalenceMl:F2} mL\n" +
                (Endpoint ? "Pink endpoint; compare with equivalence." : "H+ + OH- -> H2O | equivalence: CaVa = CbVb") + "\n" +
                $"{(docked ? (flow ? "Pouring" : "Docked - press Flow") : "Held - press Pick / dock")}   Indicator {(indicator ? "on" : "off")}";
            reactionLiquid.gameObject.SetActive(aMl + bMl > 0);
            reactionLiquid.localScale = new Vector3(1, Mathf.Max(.1f, (aMl + bMl) / 30f), 1);
            precipitate.SetActive(ProductMmol > 0);
            precipitate.transform.localScale = Vector3.one * Mathf.Clamp(.5f + ProductMmol * .3f, .5f, 1.3f);
            reaction.text = $"{(pair == 0 ? "Calcium chloride" : "Calcium nitrate")} + sodium carbonate\n" +
                $"A {aMl} mL | B {bMl} mL | both 0.10 M (virtual)\n" +
                "Ca2+ + CO3(2-) -> CaCO3(s)\n" +
                (mixed ? $"White precipitate: {ProductMmol:F2} mmol (ideal 1:1 limit)." : "Add both volumes, then Mix. White solid forms.");
        }

        private void Paint(Transform target, Color color)
        {
            tint.SetColor(ColorProperty, color);
            target.GetComponent<MeshRenderer>().SetPropertyBlock(tint);
        }
    }
}
