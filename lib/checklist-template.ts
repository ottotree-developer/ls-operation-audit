import type { ChecklistSectionDef } from "@/types/checklist";

export const CHECKLIST_VERSION = "LS-OPS-INS-01-R02";

export const CHECKLIST_TEMPLATE: ChecklistSectionDef[] = [
  {
    key: "A",
    label: "Front-of-House Inspection",
    subsections: [
      {
        key: "outlet_entrance",
        label: "Outlet Entrance",
        items: [
          { key: "signages_branding", label: "Signages & Branding", description: "All signs are bright, clean and not faded" },
          { key: "posm_entrance", label: "POSM", description: "Promotional materials at entrance are relevant and neatly placed" },
          { key: "doors", label: "Doors", description: "Mechanism opens & closes smoothly; clean handles and fixtures" },
          { key: "glass_panels_entrance", label: "Glass Panels", description: "No fingerprints, smudges or streaks" },
          { key: "entrance_mat", label: "Entrance Mat", description: "Clean and properly placed" },
          { key: "lobby_waiting_area", label: "Lobby & Waiting Area", description: "No debris, stains or wet patches; pleasant scent; music at the right volume; comfortable temperature" },
          { key: "furniture_fixtures", label: "Furniture & Fixtures", description: "Dust-free and properly arranged" },
          { key: "clean_organized_entrance", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "reception_counter",
        label: "Reception Counter",
        items: [
          { key: "counter_surface", label: "Counter Surface", description: "Wiped down — no clutter, stains or sticky residue" },
          { key: "menus", label: "Menus", description: "Printed or digital — clean, updated and fully operational" },
          { key: "pos_system", label: "POS System", description: "Ready and functional" },
          { key: "stationery", label: "Stationery", description: "Neatly organised and out of customer sight" },
          { key: "licenses", label: "Licenses", description: "Updated, clean and properly displayed" },
          { key: "queue_stands", label: "Queue Stands", description: "Clean, properly placed and not crooked or leaning" },
          { key: "staff_presentation", label: "Staff Presentation", description: "Presentable and professional look, uniform clean, pressed and worn properly; lanyard and name tag visible; welcoming conduct" },
          { key: "clean_organized_reception", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "free_flow_counter",
        label: "Free Flow Counter",
        items: [
          { key: "display_presentation", label: "Display & Presentation", description: "Counter surface is spotless — no spills or stains" },
          { key: "labeling", label: "Labeling", description: "All labels clean and correctly placed — no cracks or fading" },
          { key: "serving_utensils", label: "Serving Utensils", description: "Clean and in correct positions" },
          { key: "stock_level_ff", label: "Stock Level", description: "Adequate — nothing empty or below serving requirement" },
          { key: "condiments", label: "Condiments", description: "Creamer, sugar and stirrers fully stocked and clean" },
          { key: "clean_organized_free_flow", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "corridors_walkways",
        label: "Corridors & Walkways",
        items: [
          { key: "floors_corridors", label: "Floors", description: "Clean and dry — no peeling or torn stickers" },
          { key: "walls_skirting", label: "Walls & Skirting", description: "Free of marks, scuffs or stains" },
          { key: "no_obstruction", label: "No Obstruction", description: "Walkways and fire exits kept clear" },
          { key: "wall_artwork", label: "Wall Artwork", description: "Clean, properly hung and functional (digital or lightbox)" },
          { key: "lighting_corridors", label: "Lighting", description: "Fully functional and at correct brightness (warm white)" },
          { key: "posm_display", label: "POSM Display", description: "Updated, clean, organised and fully functional" },
          { key: "clean_organized_corridors", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "toilets",
        label: "Toilets — General Cleanliness",
        items: [
          { key: "floors_toilets", label: "Floors", description: "Swept, mopped and dry — no standing water or stains" },
          { key: "mirrors", label: "Mirrors", description: "Streak-free and polished" },
          { key: "sinks", label: "Sinks", description: "Scrubbed clean, taps polished" },
          { key: "toilet_bowls_urinals", label: "Toilet Bowls / Urinals", description: "Scrubbed clean and odor-free, with urinal mat" },
          { key: "cubicle_doors", label: "All Cubicle Doors", description: "Hinges working, locks functional" },
          { key: "walls_partitions", label: "Walls & Partitions", description: "Clean and free of graffiti or marks" },
          { key: "consumable_supplies", label: "Consumable Supplies", description: "Soap dispensers filled and working; toilet paper in adequate supply" },
          { key: "dustbins", label: "Dustbins", description: "Emptied and properly placed (including sanitary bins)" },
          { key: "ambient_toilets", label: "Ambient", description: "Air fresheners working and pleasant" },
          { key: "maintenance_check", label: "Maintenance Check", description: "All lights working; exhaust fan functional; no leaking taps/pipes or faulty flush, no loose parts/equipments" },
        ],
      },
      {
        key: "smoking_room",
        label: "Smoking Room",
        items: [
          { key: "floors_smoking", label: "Floors", description: "Swept and mopped — no ash or cigarette debris" },
          { key: "glass_panels_smoking", label: "Glass Panels", description: "Clean inside and out" },
          { key: "ashtrays_bins", label: "Ashtrays & Bins", description: "Emptied and cleaned" },
          { key: "odor_ventilation", label: "Odor & Ventilation", description: "Exhaust fan working and odor controlled" },
        ],
      },
      {
        key: "k_room",
        label: "K-Room",
        items: [
          { key: "floors_kroom", label: "Floors", description: "Swept and mopped" },
          { key: "walls_kroom", label: "Walls", description: "Clean and free of stains or peeling" },
          { key: "furniture_kroom", label: "Furniture", description: "Dusted, wiped and properly arranged" },
          { key: "cushions_upholstery", label: "Cushions / Upholstery", description: "Free of tears, stains or odor" },
          { key: "room_ambiance", label: "Room Ambiance", description: "Smells fresh — no stale smoke or odor" },
          { key: "doors_kroom", label: "Doors", description: "Handle works and hinges secure" },
          { key: "amenities_setup", label: "Amenities Setup", description: "Tissue stocked; table flip menu correctly positioned" },
          { key: "room_signage", label: "Room Signage", description: "Clean and in working order — not crooked" },
          { key: "maintenance_check_kroom", label: "Maintenance Check", description: "All lights working; no loose switches/parts/equipments" },
          { key: "clean_organized_kroom", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "audio_visual",
        label: "Audio Visual Systems",
        items: [
          { key: "tv_touchscreen", label: "TV & Touchscreen", description: "Clean and functional — no dimming or lag" },
          { key: "microphones", label: "Microphones", description: "Wiped and sanitised; battery fully charged and tested" },
          { key: "sound_system", label: "Sound System", description: "Working condition — volume, bass and treble balanced" },
          { key: "remote_controls", label: "Remote Controls", description: "Batteries checked — all buttons responsive" },
          { key: "lightings_av", label: "Lightings", description: "All modes functional" },
          { key: "kod_system", label: "KOD System", description: "Software updated; song catalogue accessible" },
          { key: "room_service_panel", label: "Room Service Panel", description: "Working condition and tested" },
        ],
      },
    ],
  },
  {
    key: "B",
    label: "Back-of-House Inspection",
    subsections: [
      {
        key: "bar_kitchen",
        label: "Bar & Kitchen",
        items: [
          { key: "equipment_bk", label: "Equipment", description: "Clean, degreased and in running condition" },
          { key: "table_top_counter", label: "Table Top & Counter", description: "Clean and organised" },
          { key: "utensils_bk", label: "Utensils", description: "Stored correctly, organised and clean" },
          { key: "floor_bk", label: "Floor", description: "Swept, mopped and dry — no standing water or stains" },
          { key: "sink_piping", label: "Sink & Piping", description: "Clean with no leaks detected" },
          { key: "drainage", label: "Drainage", description: "Cleared and odor-free" },
          { key: "exhaust_hood", label: "Exhaust Hood", description: "Filter cleaned — no grease build-up" },
          { key: "sop_bk", label: "SOP", description: "Updated and properly displayed" },
          { key: "cleaning_tools", label: "Cleaning Tools", description: "Mops, brooms and tools clean and properly placed" },
          { key: "safety_bk", label: "Safety", description: "Fire extinguisher available and not expired" },
          { key: "clean_organized_bar_kitchen", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "storage_area",
        label: "Storage Area",
        items: [
          { key: "fifo", label: "FIFO", description: "Applied and checked" },
          { key: "chiller_freezer", label: "Chiller & Freezer", description: "Clean; temperature within range; no ice build-up" },
          { key: "organisation_storage", label: "Organisation", description: "Stock labelled with received date; no expired or damaged product" },
          { key: "par_level", label: "Par Level", description: "No critically low stock items" },
          { key: "open_items", label: "Open Items", description: "Bottles and packaging sealed and stored correctly" },
          { key: "floor_storage", label: "Floor", description: "Swept, mopped and dry — no standing water or stains" },
          { key: "chemicals", label: "Chemicals", description: "Stored separately and clearly labelled" },
          { key: "disposal_waste", label: "Disposal & Waste", description: "Accumulated rubbish and broken items cleared for proper disposal" },
          { key: "clean_organized_storage", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "server_room",
        label: "Server Room",
        items: [
          { key: "floor_server", label: "Floor", description: "Swept and mopped" },
          { key: "equipment_server", label: "Equipment", description: "All equipment fully functional, organised and clutter-free" },
          { key: "cable_wiring_server", label: "Cable & Wiring", description: "Cables labelled and neat — no exposed wiring" },
          { key: "room_temperature", label: "Room Temperature", description: "Within safe operating range" },
          { key: "security_safety_server", label: "Security & Safety", description: "Locked with restricted access; fire extinguisher available and not expired" },
          { key: "organized_server", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
      {
        key: "super_room",
        label: "Super Room",
        items: [
          { key: "floor_super", label: "Floor", description: "Swept and mopped" },
          { key: "equipment_super", label: "Equipment", description: "All equipment fully functional, organised and clutter-free" },
          { key: "cable_wiring_super", label: "Cable & Wiring", description: "Cables labelled and neat — no exposed wiring" },
          { key: "security_safety_super", label: "Security & Safety", description: "Locked with restricted access; fire extinguisher available and not expired" },
          { key: "organized_super", label: "Clean & Organized", description: "Overall are well maintained and not messy" },
        ],
      },
    ],
  },
];

export const ALL_ITEM_KEYS: string[] = CHECKLIST_TEMPLATE.flatMap((section) =>
  section.subsections.flatMap((sub) => sub.items.map((item) => item.key))
);

export const TOTAL_ITEM_COUNT = ALL_ITEM_KEYS.length;

export function findItemDef(itemKey: string) {
  for (const section of CHECKLIST_TEMPLATE) {
    for (const sub of section.subsections) {
      const item = sub.items.find((i) => i.key === itemKey);
      if (item) return { section, subsection: sub, item };
    }
  }
  return null;
}

export function findSubsectionDef(subsectionKey: string) {
  for (const section of CHECKLIST_TEMPLATE) {
    const subsection = section.subsections.find((s) => s.key === subsectionKey);
    if (subsection) return { section, subsection };
  }
  return null;
}
