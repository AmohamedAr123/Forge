import type { EquipmentTypeId } from '../types/wiki';

const BASE_URL = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';

function joinBase(relPath: string): string {
  const prefix = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
  return `${prefix}${relPath.replace(/^\/+/, '')}`;
}

export const MATERIAL_ICON_IDS = new Set<string>([
  'abyssal_horn',
  'abyssal_shard',
  'acid_gland',
  'adamant',
  'alchemy_spores',
  'alpha_tusk_ivory',
  'ashwood',
  'astral_adamant',
  'astral_quartz',
  'astral_silk',
  'basilisk_hide',
  'black_steel',
  'blazemithril',
  'bloodoak',
  'bloodstone',
  'boarhide',
  'bog_iron',
  'borax_flux',
  'bronze',
  'carbon_steel',
  'celestial_cypress',
  'celestial_iridium',
  'chitin_plate',
  'chrono_void_alloy',
  'chronos_core',
  'cinder_heart',
  'cobalt_ore',
  'cold_brine',
  'cursed_bone',
  'deep_coal',
  'demonite_ore',
  'dragon_coke',
  'dragonbone',
  'drake_carapace',
  'elder_dragon_scale',
  'embersteel',
  'frost_marrow',
  'frostsilver',
  'gargoyle_wing',
  'garnet',
  'glacial_amber',
  'glacial_obsidian',
  'glacier_heart',
  'gnoll_hide',
  'golem_core',
  'heart_ebony',
  'ironbark',
  'jade_cluster',
  'limestone_flux',
  'lumina_sap',
  'malachite_ore',
  'mithril',
  'moonsteel_ore',
  'necrotic_onyx',
  'nether_sulfur',
  'obsidian_iron',
  'orichalcum_ore',
  'orichalcum_steel',
  'peat_fuel',
  'petrified_yew',
  'phoenix_ash_plume',
  'primordial_aether',
  'pyrite_dust',
  'pyroclast_ruby',
  'red_iron',
  'sapphire',
  'shadow_pelt',
  'silver_alloy',
  'soul_silver',
  'star_iron',
  'star_tallow',
  'storm_gland',
  'storm_iron',
  'sunstone',
  'tempering_oil',
  'thunder_amber',
  'titan_spark',
  'topaz',
  'venom_sac',
  'void_opal',
  'void_titanium',
  'whisperwillow',
  'wolf_pelt',
  'wood_charcoal',
  'world_soul_coal',
  'wyvern_scale',
  'yeti_fur',
]);

export const BLUEPRINT_ICON_FILES: Record<EquipmentTypeId, readonly string[]> = {
  axes: [
    'berserker_crescent_axe.png',
    'butcher_cleaver.png',
    'double_bit_labrys.png',
    'molten_execution_axe.png',
    'raider_bearded_axe.png',
    'sovereign_execution_axe.png',
    'throwing_tomahawk.png',
    'vanguard_battleaxe.png',
    'warchief_labrys.png',
    'woodcutter_hatchet.png',
    'world_hew_labrys.png',
  ],
  bows: [
    'astral_shadow_bow.png',
    'falcon_greatbow.png',
    'forest_shortbow.png',
    'phantom_recurve.png',
    'shadow_string_horsebow.png',
    'stalker_recurve_bow.png',
    'star_sinew_greatbow.png',
    'storm_draw_composite_warbow.png',
    'willow_longbow.png',
  ],
  chestplates: [
    'adamant_full_harness.png',
    'ashwarden_scale_hauberk.png',
    'crown_breastplate.png',
    'riveted_brigandine.png',
    'sovereign_titan_carapace.png',
    'vanguard_gothic_cuirass.png',
  ],
  cloaks: [
    'direwolf_pelt_mantle.png',
    'eclipse_aether_mantle.png',
    'royal_banner_cape.png',
    'shadowstalker_shroud.png',
    'wyvern_scale_drape.png',
  ],
  crossbows: [
    'armor_bane_bodkin_crossbow.png',
    'astral_scorpion_launcher.png',
    'clockwork_siege_crossbow.png',
    'mercenary_repeating_crossbow.png',
    'sovereign_bodkin_crossbow.png',
    'steel_lathed_bodkin_crossbow.png',
    'watchtower_light_arbalest.png',
  ],
  daggers: [
    'abyssal_shadowfang.png',
    'copper_hilted_dirk.png',
    'crimson_kukri.png',
    'crude_iron_dagger.png',
    'frost_tip_rondel.png',
    'gutter_stiletto.png',
    'merciless_kukri.png',
    'nightwatch_parrying_dagger.png',
    'phantom_shadowfang.png',
    'sanguine_kris.png',
    'shadowfang_dirk.png',
    'silent_misericorde.png',
    'sovereign_misericorde.png',
    'viper_kris.png',
  ],
  forge_hammers: [
    'apprentice_smith_hammer.png',
    'artificer_ball_peen_hammer.png',
    'balanced_rounding_hammer.png',
    'ember_tempered_fuller_hammer.png',
    'grand_star_iron_chisel_hammer.png',
    'runic_anvil_maul.png',
  ],
  gauntlets: [
    'artificer_smithing_mitts.png',
    'frostbite_vambraces.png',
    'sovereign_articulated_claws.png',
    'titan_runic_cuffs.png',
    'vanguard_plate_gauntlets.png',
    'workman_leather_grips.png',
  ],
  greaves: [
    'eternal_stalker_striders.png',
    'frostbite_brigandine_boots.png',
    'heavy_sabaton_greaves.png',
    'marching_shin_guards.png',
    'quarry_work_boots.png',
    'titan_plate_cuisses.png',
  ],
  greatswords: [
    'abyss_reaver_odachi.png',
    'cataclysm_zweihander.png',
    'drake_slayer_montante.png',
    'frontier_claymore.png',
    'horizon_odachi.png',
    'siege_zweihander.png',
    'sovereign_claymore.png',
    'titan_executioner.png',
    'world_render_greatsabre.png',
  ],
  helmets: [
    'abyssal_war_crown.png',
    'ashwarden_barbute.png',
    'immortal_armet.png',
    'iron_kettle_helm.png',
    'miner_skullcap.png',
    'paladin_greathelm.png',
    'visored_sallet.png',
  ],
  jewelry: [
    'arcanum_rune_medallion.png',
    'bloodstone_chain_amulet.png',
    'copper_signet_ring.png',
    'guild_core_brooch.png',
    'mysterious_relic_talisman.png',
    'sovereign_crown_circlet.png',
  ],
  rings: [
    'copper_signet_ring.png',
    'sovereign_crown_circlet.png',
  ],
  bracelets: [
    'guild_core_brooch.png',
    'sovereign_crown_circlet.png',
  ],
  necklaces: [
    'arcanum_rune_medallion.png',
    'bloodstone_chain_amulet.png',
    'mysterious_relic_talisman.png',
  ],
  light_armor: [
    'arcanum_scholar_robe.png',
    'hunter_gambeson.png',
    'phantom_assassin_shroud.png',
    'shadowstalker_ranger_coat.png',
    'sovereign_astral_vestment.png',
    'tanned_leather_jerkin.png',
    'wyvern_scale_vest.png',
  ],
  longswords: [
    'armor_piercer_estoc.png',
    'cavalry_sabre.png',
    'celestial_flamberge.png',
    'cinder_edge_flamberge.png',
    'duellist_rapier.png',
    'eternal_sabre.png',
    'frostbite_bastard_sword.png',
    'garrison_arming_sword.png',
    'heavy_broadsword.png',
    'runic_flamberge.png',
    'squire_broadsword.png',
    'valor_sovereign_rapier.png',
  ],
  orbs: [
    'abyssal_void_sphere.png',
    'apprentice_glass_sphere.png',
    'arcanum_arcane_orb.png',
    'astral_arcane_orb.png',
    'ember_heart_caged_core.png',
    'grand_astrolabe_orb.png',
  ],
  pickaxes: [
    'cinder_bore_heavy_pick.png',
    'copper_pit_heavy_pick.png',
    'crude_iron_pickaxe.png',
    'deep_seam_bore_mattock.png',
    'mithril_breaker_heavy_pick.png',
    'primordial_titan_auger_pick.png',
    'quarry_mattock.png',
    'runic_pickaxe.png',
  ],
  shields: [
    'adamant_pavise.png',
    'ashwarden_kite_shield.png',
    'frostbite_lantern_shield.png',
    'iron_rimmed_heater_shield.png',
    'militia_round_shield.png',
    'unbreakable_bastion_bulwark.png',
    'vanguard_tower_shield.png',
    'wooden_buckler.png',
  ],
  shortswords: [
    'abyssal_cinquedea.png',
    'caravan_gladius.png',
    'corsair_cutlass.png',
    'duelist_wakizashi.png',
    'eternal_wakizashi.png',
    'moonlit_jian.png',
    'silvered_wakizashi.png',
    'simple_shortsword.png',
    'sovereign_gladius.png',
    'stalwart_katzbalger.png',
    'swift_jian.png',
    'vanguard_gladius.png',
    'watchman_cinquedea.png',
  ],
  spears: [
    'abyssal_trident.png',
    'ashwarden_halberd.png',
    'dragoon_war_lance.png',
    'hunter_short_spear.png',
    'imperial_halberd.png',
    'ironbark_boar_spear.png',
    'phalanx_partisan.png',
    'sky_piercer_halberd.png',
    'sweeping_glaive.png',
    'valkyrie_naginata.png',
  ],
  staves: [
    'arcanum_battlestaff.png',
    'ember_tipped_quarterstaff.png',
    'grand_conduit_staff.png',
    'oak_apprentice_rod.png',
    'primordial_void_spire.png',
    'scholar_wand.png',
    'tempest_runestaff.png',
  ],
  warhammers: [
    'cathedral_sledge_pike.png',
    'ironbound_club.png',
    'knightly_bec_de_corbin.png',
    'primordial_bec_de_corbin.png',
    'quarry_mace.png',
    'siege_warhammer.png',
    'spiked_morningstar.png',
    'star_fall_judgment_maul.png',
    'thunder_greatmaul.png',
    'titan_anvil_maul.png',
    'vanguard_flanged_maul.png',
  ],
};

const DEFAULT_BLUEPRINT_FILE: Record<EquipmentTypeId, string> = {
  daggers: 'abyssal_shadowfang.png',
  shortswords: 'sovereign_gladius.png',
  longswords: 'celestial_flamberge.png',
  greatswords: 'cataclysm_zweihander.png',
  axes: 'molten_execution_axe.png',
  warhammers: 'titan_anvil_maul.png',
  forge_hammers: 'artificer_ball_peen_hammer.png',
  pickaxes: 'deep_seam_bore_mattock.png',
  spears: 'imperial_halberd.png',
  bows: 'stalker_recurve_bow.png',
  crossbows: 'clockwork_siege_crossbow.png',
  staves: 'grand_conduit_staff.png',
  orbs: 'grand_astrolabe_orb.png',
  shields: 'iron_rimmed_heater_shield.png',
  helmets: 'paladin_greathelm.png',
  chestplates: 'vanguard_gothic_cuirass.png',
  light_armor: 'shadowstalker_ranger_coat.png',
  gauntlets: 'vanguard_plate_gauntlets.png',
  greaves: 'heavy_sabaton_greaves.png',
  cloaks: 'royal_banner_cape.png',
  jewelry: 'sovereign_crown_circlet.png',
  rings: 'copper_signet_ring.png',
  bracelets: 'guild_core_brooch.png',
  necklaces: 'arcanum_rune_medallion.png',
};

const ICON_FOLDER_ALIAS: Partial<Record<EquipmentTypeId, string>> = {
  rings: 'jewelry',
  bracelets: 'jewelry',
  necklaces: 'jewelry',
};

const QUALITY_PREFIX_RE =
  /^(?:ruined|slag|common|uncommon|very\s+rare|rare|epic|unique|legendary|mysterious)\s+/i;

function slugifyName(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function tokenize(raw: string): string[] {
  return slugifyName(raw)
    .split('_')
    .filter((tok) => tok.length >= 2);
}

export function getMaterialIconUrl(materialId: string): string {
  const safeId = MATERIAL_ICON_IDS.has(materialId) ? materialId : 'bog_iron';
  return joinBase(`assets/Icons/marterial%20icons/${safeId}.png`);
}

export function getBlueprintIconUrl(
  typeId: EquipmentTypeId,
  name?: string,
  silhouette?: string
): string {
  const folder = ICON_FOLDER_ALIAS[typeId] ?? typeId;
  const files = BLUEPRINT_ICON_FILES[typeId] ?? [];
  const cleanName = (name ?? '').trim().replace(QUALITY_PREFIX_RE, '').trim();

  if (cleanName) {
    const exactFile = `${slugifyName(cleanName)}.png`;
    if (files.includes(exactFile)) {
      return joinBase(`assets/Icons/blueprint-icons/${folder}/${exactFile}`);
    }
  }

  const nameTokens = cleanName ? tokenize(cleanName) : [];
  const silTokens = silhouette ? tokenize(silhouette) : [];

  if ((nameTokens.length > 0 || silTokens.length > 0) && files.length > 0) {
    let bestFile = '';
    let bestScore = 0;

    for (const file of files) {
      const fileStem = file.replace(/\.png$/, '');
      const fileTokens = new Set(fileStem.split('_'));
      let score = 0;

      for (const tok of nameTokens) {
        if (fileTokens.has(tok)) {
          score += 3;
        } else if (fileStem.includes(tok)) {
          score += 1;
        }
      }

      for (const tok of silTokens) {
        if (fileTokens.has(tok)) {
          score += 4;
        } else if (fileStem.includes(tok)) {
          score += 2;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestFile = file;
      }
    }

    if (bestFile) {
      return joinBase(`assets/Icons/blueprint-icons/${folder}/${bestFile}`);
    }
  }

  const fallback = DEFAULT_BLUEPRINT_FILE[typeId] ?? files[0] ?? 'abyssal_shadowfang.png';
  return joinBase(`assets/Icons/blueprint-icons/${folder}/${fallback}`);
}
