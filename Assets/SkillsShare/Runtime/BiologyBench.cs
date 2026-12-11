using UnityEngine;

namespace SkillShareVR
{
    public sealed class BiologyBench : MonoBehaviour
    {
        public enum Operation { Slide, Place, Zoom, FocusNear, FocusFar, PanLeft, PanRight, PanUp, PanDown, MicroscopeReset,
            CellType, Structure, Isolate, RotateLeft, RotateRight, CellReset }
        private static readonly string[] Names = { "Membrane", "Cytoplasm", "Nucleus", "Mitochondria", "Ribosomes",
            "Endoplasmic reticulum", "Golgi apparatus", "Vacuole", "Chloroplast" };
        private static readonly string[] Functions = {
            "Selective boundary controls transport.", "Aqueous medium for cell reactions.",
            "Contains DNA and coordinates gene activity.", "Produce most ATP by aerobic respiration.",
            "Build proteins from messenger RNA.", "Rough ER processes proteins; smooth ER makes lipids.",
            "Modifies and sorts proteins and lipids.", "Plant central vacuole stores water and supports turgor.",
            "Converts light energy to sugars by photosynthesis."
        };
        private const string ColorProperty = "_BaseColor";
        [SerializeField] private MeshRenderer microscopeView;
        [SerializeField] private Texture2D plantSlide, animalSlide;
        [SerializeField] private Transform stageSlide, models;
        [SerializeField] private GameObject plantModel, animalModel;
        [SerializeField] private TextMesh microscope, cells;
        private Material slideMaterial;
        private MaterialPropertyBlock highlight;
        private int slideSelection, mounted = -1, magnification = 0, focus;
        private Vector2 pan;
        private bool plant = true, isolated;
        private int selected;
        private float yaw;
        public bool Focused => mounted >= 0 && focus == BestFocus;
        public int Magnification => magnification switch { 0 => 40, 1 => 100, _ => 400 };
        public int MountedSlide => mounted;
        public Vector2 Pan => pan;
        public bool Isolated => isolated;
        public bool Plant => plant;
        public int SelectedStructure => selected;
        private int BestFocus => (mounted == 0 ? 2 : 3) + magnification;

        public void Configure(MeshRenderer screen, Texture2D plantImage, Texture2D animalImage, Transform slide,
            Transform cellModels, GameObject plantCell, GameObject animalCell, TextMesh microscopeDisplay, TextMesh cellDisplay)
        {
            microscopeView = screen;
            plantSlide = plantImage;
            animalSlide = animalImage;
            stageSlide = slide;
            models = cellModels;
            plantModel = plantCell;
            animalModel = animalCell;
            microscope = microscopeDisplay;
            cells = cellDisplay;
        }

        private void Awake()
        {
            highlight = new MaterialPropertyBlock();
            slideMaterial = microscopeView.material;
            RefreshMicroscope();
            RefreshCells();
        }

        private void OnDestroy()
        {
            if (slideMaterial) Destroy(slideMaterial);
        }

        public void Act(Operation operation)
        {
            switch (operation)
            {
                case Operation.Slide: slideSelection = 1 - slideSelection; break;
                case Operation.Place: mounted = slideSelection; pan = Vector2.zero; break;
                case Operation.Zoom: magnification = (magnification + 1) % 3; break;
                case Operation.FocusNear: focus = Mathf.Max(0, focus - 1); break;
                case Operation.FocusFar: focus = Mathf.Min(7, focus + 1); break;
                case Operation.PanLeft: pan.x -= .13f; break;
                case Operation.PanRight: pan.x += .13f; break;
                case Operation.PanUp: pan.y += .13f; break;
                case Operation.PanDown: pan.y -= .13f; break;
                case Operation.MicroscopeReset:
                    mounted = -1;
                    slideSelection = magnification = focus = 0;
                    pan = Vector2.zero;
                    break;
                case Operation.CellType: plant = !plant; selected = 0; isolated = false; break;
                case Operation.Structure: selected = (selected + 1) % (plant ? Names.Length : 7); break;
                case Operation.Isolate: isolated = !isolated; break;
                case Operation.RotateLeft: yaw -= 30; break;
                case Operation.RotateRight: yaw += 30; break;
                case Operation.CellReset: plant = true; selected = 0; isolated = false; yaw = 0; break;
            }
            RefreshMicroscope();
            RefreshCells();
        }

        public void SelectStructure(int id)
        {
            selected = id;
            RefreshCells();
        }

        private void RefreshMicroscope()
        {
            stageSlide.gameObject.SetActive(mounted >= 0);
            var texture = mounted == 0 ? plantSlide : animalSlide;
            if (mounted >= 0)
                texture.mipMapBias = Focused ? 0f : Mathf.Min(7, Mathf.Abs(focus - BestFocus) * 1.6f);
            float size = magnification switch { 0 => .86f, 1 => .48f, _ => .22f };
            float extent = (1 - size) / 2;
            pan = new Vector2(Mathf.Clamp(pan.x, -extent, extent), Mathf.Clamp(pan.y, -extent, extent));
            stageSlide.localPosition = new Vector3(-.88f + pan.x * .09f, 1.351f, -.15f + pan.y * .06f);
            slideMaterial.SetTexture("_BaseMap", mounted >= 0 ? texture : Texture2D.blackTexture);
            slideMaterial.SetTextureScale("_BaseMap", Vector2.one * size);
            slideMaterial.SetTextureOffset("_BaseMap", Vector2.one * extent + pan);
            microscope.text = $"Tray {(slideSelection == 0 ? "onion epidermis" : "cheek epithelium")} | {Magnification}x\n" +
                (mounted < 0 ? "Choose Slide, then Place on stage." :
                $"{(mounted == 0 ? "Onion epidermis" : "Cheek epithelium")} | Focus {focus} {(Focused ? "sharp" : "blurred")}") + "\n" +
                (mounted == 0 ? "Green borders: cell walls | Purple: nuclei" : "Pink borders: membranes | Purple: nuclei") + "\nIllustrated specimen, not a micrograph.";
        }

        private void RefreshCells()
        {
            plantModel.SetActive(plant);
            animalModel.SetActive(!plant);
            models.localRotation = Quaternion.Euler(0, yaw, 0);
            var model = plant ? plantModel : animalModel;
            highlight.SetColor(ColorProperty, new Color(1f,.76f,.22f));
            for (int i = 0; i < model.transform.childCount; i++)
            {
                var part = model.transform.GetChild(i);
                part.gameObject.SetActive(!isolated || i == selected);
                foreach (var renderer in part.GetComponentsInChildren<MeshRenderer>(true))
                    renderer.SetPropertyBlock(i == selected ? highlight : null);
            }
            cells.text = $"{(plant ? "Plant" : "Animal")} cell | {Names[selected]}{(isolated ? " (isolated)" : "")}\n" +
                Functions[selected] + "\nSelect a structure or use Next part.\nSchematic 3D model; structures not to scale.";
        }
    }
}

