import * as THREE from 'three';

export type AvatarHatType =
  | 'none'
  | 'cap'
  | 'fedora'
  | 'chef'
  | 'helmet'
  | 'visor'
  | 'beanie'
  | 'safari'
  | 'wizard'
  | 'cowboy'
  | 'headband'
  | 'headset'
  | 'knight';

export interface AvatarSkinDef {
  id: string;
  name: string;
  role: string;
  skinColor: number;
  hairColor: number;
  shirtColor: number;
  pantsColor: number;
  accentColor: number;
  hatType: AvatarHatType;
  hatColor: number;
  glasses?: 'none' | 'shades' | 'visor' | 'round';
}

export const DEFAULT_AVATAR_SKIN_ID = 'night_guard';

export const AVATAR_SKINS: AvatarSkinDef[] = [
  {
    id: 'night_guard',
    name: 'Night Guard',
    role: 'Security Shift Officer',
    skinColor: 0xe6be9e,
    hairColor: 0x2c1e16,
    shirtColor: 0x1e3a8a,
    pantsColor: 0x0f172a,
    accentColor: 0xfacc15,
    hatType: 'cap',
    hatColor: 0x0f172a,
    glasses: 'none',
  },
  {
    id: 'detective',
    name: 'Noir Detective',
    role: 'Midnight Investigator',
    skinColor: 0xd9ad8b,
    hairColor: 0x1f1916,
    shirtColor: 0x92785b,
    pantsColor: 0x292524,
    accentColor: 0xf59e0b,
    hatType: 'fedora',
    hatColor: 0x453425,
    glasses: 'none',
  },
  {
    id: 'chef',
    name: 'Faz-Chef',
    role: 'Kitchen & Pizza Pro',
    skinColor: 0xf0c9ab,
    hairColor: 0x3b2618,
    shirtColor: 0xf8fafc,
    pantsColor: 0x1e293b,
    accentColor: 0xef4444,
    hatType: 'chef',
    hatColor: 0xffffff,
    glasses: 'none',
  },
  {
    id: 'mechanic',
    name: 'Mechanic',
    role: 'Arcade & Car Tech',
    skinColor: 0xc68e66,
    hairColor: 0x1c1411,
    shirtColor: 0x2563eb,
    pantsColor: 0x1e3a5f,
    accentColor: 0xf97316,
    hatType: 'cap',
    hatColor: 0xb91c1c,
    glasses: 'none',
  },
  {
    id: 'firefighter',
    name: 'Fire Marshal',
    role: 'Emergency Rescue',
    skinColor: 0x8d5b3e,
    hairColor: 0x111111,
    shirtColor: 0x27272a,
    pantsColor: 0x18181b,
    accentColor: 0xfde047,
    hatType: 'helmet',
    hatColor: 0xdc2626,
    glasses: 'visor',
  },
  {
    id: 'paramedic',
    name: 'Paramedic',
    role: 'First Aid Responder',
    skinColor: 0xf1c7a8,
    hairColor: 0x7c2d12,
    shirtColor: 0x059669,
    pantsColor: 0x064e3b,
    accentColor: 0xfef2f2,
    hatType: 'visor',
    hatColor: 0x047857,
    glasses: 'none',
  },
  {
    id: 'police_officer',
    name: 'Town Officer',
    role: 'Street Patrol',
    skinColor: 0xa66f4c,
    hairColor: 0x18181b,
    shirtColor: 0x172554,
    pantsColor: 0x090d1a,
    accentColor: 0x38bdf8,
    hatType: 'cap',
    hatColor: 0x1e3a8a,
    glasses: 'shades',
  },
  {
    id: 'skater',
    name: 'Street Skater',
    role: 'Downtown Cruiser',
    skinColor: 0xe9bfa0,
    hairColor: 0xd97706,
    shirtColor: 0x0d9488,
    pantsColor: 0x334155,
    accentColor: 0x2dd4bf,
    hatType: 'beanie',
    hatColor: 0x14b8a6,
    glasses: 'none',
  },
  {
    id: 'hacker',
    name: 'Tech Hacker',
    role: 'Systems Specialist',
    skinColor: 0xd6ac8e,
    hairColor: 0x0f172a,
    shirtColor: 0x111827,
    pantsColor: 0x030712,
    accentColor: 0x22d3ee,
    hatType: 'beanie',
    hatColor: 0x1e293b,
    glasses: 'visor',
  },
  {
    id: 'scientist',
    name: 'Lab Scientist',
    role: 'Robotics Researcher',
    skinColor: 0xf3ccb0,
    hairColor: 0x64748b,
    shirtColor: 0xe2e8f0,
    pantsColor: 0x334155,
    accentColor: 0xa855f7,
    hatType: 'none',
    hatColor: 0xe2e8f0,
    glasses: 'round',
  },
  {
    id: 'explorer',
    name: 'Trail Explorer',
    role: 'Wilderness Scout',
    skinColor: 0xc28a62,
    hairColor: 0x3f2414,
    shirtColor: 0xa16207,
    pantsColor: 0x451a03,
    accentColor: 0x84cc16,
    hatType: 'safari',
    hatColor: 0x78350f,
    glasses: 'none',
  },
  {
    id: 'biker',
    name: 'Highway Biker',
    role: 'Route 87 Rider',
    skinColor: 0xe0b18f,
    hairColor: 0x1c1917,
    shirtColor: 0x1c1917,
    pantsColor: 0x0c0a09,
    accentColor: 0xef4444,
    hatType: 'helmet',
    hatColor: 0x18181b,
    glasses: 'shades',
  },
  {
    id: 'reporter',
    name: 'Night Reporter',
    role: 'City News Desk',
    skinColor: 0x8b583c,
    hairColor: 0x09090b,
    shirtColor: 0x881337,
    pantsColor: 0x1f2937,
    accentColor: 0xfda4af,
    hatType: 'none',
    hatColor: 0x881337,
    glasses: 'round',
  },
  {
    id: 'astronaut',
    name: 'Space Cadet',
    role: 'Orbit Crew',
    skinColor: 0xedd0b8,
    hairColor: 0x451a03,
    shirtColor: 0xf1f5f9,
    pantsColor: 0xcbd5e1,
    accentColor: 0xf97316,
    hatType: 'helmet',
    hatColor: 0xf8fafc,
    glasses: 'visor',
  },
  {
    id: 'knight',
    name: 'Arcade Knight',
    role: 'Royal Defender',
    skinColor: 0xe5bb9c,
    hairColor: 0x78350f,
    shirtColor: 0x64748b,
    pantsColor: 0x475569,
    accentColor: 0x3b82f6,
    hatType: 'knight',
    hatColor: 0x94a3b8,
    glasses: 'visor',
  },
  {
    id: 'wizard',
    name: 'Star Wizard',
    role: 'Midnight Mystic',
    skinColor: 0xdab090,
    hairColor: 0xe2e8f0,
    shirtColor: 0x312e81,
    pantsColor: 0x1e1b4b,
    accentColor: 0xfbbf24,
    hatType: 'wizard',
    hatColor: 0x3730a3,
    glasses: 'round',
  },
  {
    id: 'park_ranger',
    name: 'Lake Ranger',
    role: 'Whispering Pines Guide',
    skinColor: 0x9d6847,
    hairColor: 0x261710,
    shirtColor: 0x166534,
    pantsColor: 0x3f2e1d,
    accentColor: 0xfacc15,
    hatType: 'safari',
    hatColor: 0x14532d,
    glasses: 'none',
  },
  {
    id: 'ninja',
    name: 'Shadow Ninja',
    role: 'Silent Runner',
    skinColor: 0xdfb495,
    hairColor: 0x09090b,
    shirtColor: 0x18181b,
    pantsColor: 0x09090b,
    accentColor: 0xdc2626,
    hatType: 'headband',
    hatColor: 0xdc2626,
    glasses: 'none',
  },
  {
    id: 'cowboy',
    name: 'Outlaw Sheriff',
    role: 'Frontier Marshal',
    skinColor: 0xc98d63,
    hairColor: 0x451a03,
    shirtColor: 0xb45309,
    pantsColor: 0x1e3a8a,
    accentColor: 0xfde047,
    hatType: 'cowboy',
    hatColor: 0x78350f,
    glasses: 'none',
  },
  {
    id: 'lifeguard',
    name: 'Lake Lifeguard',
    role: 'Shore Patrol',
    skinColor: 0xf2c6a6,
    hairColor: 0xeab308,
    shirtColor: 0xdc2626,
    pantsColor: 0x991b1b,
    accentColor: 0xffffff,
    hatType: 'visor',
    hatColor: 0xef4444,
    glasses: 'shades',
  },
  {
    id: 'hazmat_tech',
    name: 'Hazmat Tech',
    role: 'Containment Unit',
    skinColor: 0xe5bc9d,
    hairColor: 0x1f2937,
    shirtColor: 0xeab308,
    pantsColor: 0xca8a04,
    accentColor: 0x18181b,
    hatType: 'helmet',
    hatColor: 0xfacc15,
    glasses: 'visor',
  },
  {
    id: 'courier',
    name: 'Night Courier',
    role: 'Express Delivery',
    skinColor: 0x7c4a31,
    hairColor: 0x09090b,
    shirtColor: 0xea580c,
    pantsColor: 0x1f2937,
    accentColor: 0x38bdf8,
    hatType: 'cap',
    hatColor: 0xc2410c,
    glasses: 'none',
  },
  {
    id: 'arcade_pro',
    name: 'Arcade Champ',
    role: 'High-Score Legend',
    skinColor: 0xe9c0a1,
    hairColor: 0x9333ea,
    shirtColor: 0xdb2777,
    pantsColor: 0x1e1b4b,
    accentColor: 0x22d3ee,
    hatType: 'headset',
    hatColor: 0x06b6d4,
    glasses: 'visor',
  },
  {
    id: 'diner_server',
    name: 'Diner Server',
    role: "Joe's 24/7 Staff",
    skinColor: 0xd8a885,
    hairColor: 0x5c341d,
    shirtColor: 0x0284c7,
    pantsColor: 0x0f172a,
    accentColor: 0xf8fafc,
    hatType: 'visor',
    hatColor: 0xf8fafc,
    glasses: 'none',
  },
  {
    id: 'janitor',
    name: 'Custodian',
    role: 'Building Maintenance',
    skinColor: 0xb6815b,
    hairColor: 0x374151,
    shirtColor: 0x4d7c0f,
    pantsColor: 0x365314,
    accentColor: 0xfbbf24,
    hatType: 'beanie',
    hatColor: 0x3f6212,
    glasses: 'none',
  },
];

export const AVATAR_SKIN_MAP: Record<string, AvatarSkinDef> = Object.fromEntries(
  AVATAR_SKINS.map((s) => [s.id, s])
);

export function isValidAvatarSkinId(id: unknown): id is string {
  return typeof id === 'string' && id in AVATAR_SKIN_MAP;
}

export function getAvatarSkin(id?: string): AvatarSkinDef {
  if (id && id in AVATAR_SKIN_MAP) return AVATAR_SKIN_MAP[id];
  return AVATAR_SKIN_MAP[DEFAULT_AVATAR_SKIN_ID];
}

export function hexNumToCss(num: number): string {
  return `#${num.toString(16).padStart(6, '0')}`;
}

export interface BuiltHumanAvatar {
  group: THREE.Group;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  knifeGroup: THREE.Group;
}

/**
 * Builds a clean, distinct 3D human character mesh for any of the 25 non-animatronic skins.
 */
export function buildHumanAvatarMesh(skinId: string | undefined, isSoftwareGl: boolean): BuiltHumanAvatar {
  const skin = getAvatarSkin(skinId);
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const makeMat = (color: number, metalness = 0.08, roughness = 0.68) => {
    const m = isSoftwareGl
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.72 })
      : new THREE.MeshStandardMaterial({ color, metalness, roughness });
    mats.push(m);
    return m;
  };

  const skinMat = makeMat(skin.skinColor, 0.04, 0.76);
  const hairMat = makeMat(skin.hairColor, 0.05, 0.85);
  const shirtMat = makeMat(skin.shirtColor, 0.12, 0.65);
  const pantsMat = makeMat(skin.pantsColor, 0.08, 0.75);
  const accentMat = makeMat(skin.accentColor, 0.25, 0.45);
  const hatMat = makeMat(skin.hatColor, 0.15, 0.55);
  const shoeMat = makeMat(0x111827, 0.1, 0.7);

  // Legs + Shoes (hip-pivoted for crisp walking/running animation)
  const legGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.74, 0.24));
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.32));
  const buildLegPivot = (lx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, 0.78, 0);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(0, -0.36, 0);
    pivot.add(leg);
    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.71, -0.03);
    pivot.add(shoe);
    group.add(pivot);
    return pivot;
  };
  const leftLegPivot = buildLegPivot(-0.14);
  const rightLegPivot = buildLegPivot(0.14);

  // Torso + Accent Belt / Stripe
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.74, 0.32)), shirtMat);
  torso.position.set(0, 1.15, 0);
  group.add(torso);

  const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.12, 0.34)), accentMat);
  stripe.position.set(0, 0.88, 0);
  group.add(stripe);

  const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.16, 0.04)), accentMat);
  badge.position.set(0.14, 1.30, -0.17);
  group.add(badge);

  // Arms (shoulder-pivoted for walking/running animation + optional held knife)
  const armGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.66, 0.2));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.09, 8, 8));
  const buildArmPivot = (ax: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(ax, 1.44, 0);
    const arm = new THREE.Mesh(armGeo, shirtMat);
    arm.position.set(0, -0.30, 0);
    pivot.add(arm);
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.67, 0);
    pivot.add(hand);
    group.add(pivot);
    return pivot;
  };
  const leftArmPivot = buildArmPivot(-0.38);
  const rightArmPivot = buildArmPivot(0.38);

  const knifeGroup = new THREE.Group();
  knifeGroup.position.set(0, -0.68, -0.12);
  knifeGroup.rotation.x = -0.35;
  const handleMat = makeMat(0x27272a, 0.2, 0.65);
  const bladeMat = makeMat(0xe2e8f0, 0.85, 0.18);
  const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.18)), handleMat);
  handle.position.set(0, 0, 0.02);
  knifeGroup.add(handle);
  const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.035, 0.035)), handleMat);
  guard.position.set(0, 0, -0.07);
  knifeGroup.add(guard);
  const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.022, 0.06, 0.34)), bladeMat);
  blade.position.set(0, 0.005, -0.25);
  knifeGroup.add(blade);
  knifeGroup.visible = false;
  rightArmPivot.add(knifeGroup);

  // Head + Hair + Eyes
  const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.46, 0.44)), skinMat);
  head.position.set(0, 1.77, 0);
  group.add(head);

  const hairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.34, 0.24)), hairMat);
  hairBack.position.set(0, 1.85, 0.12);
  group.add(hairBack);

  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.07, 0.03));
  const eyeMat = makeMat(0x0f172a, 0.2, 0.3);
  [-0.10, 0.10].forEach((ex) => {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(ex, 1.79, -0.225);
    group.add(eye);
  });

  // Glasses / Visor
  if (skin.glasses && skin.glasses !== 'none') {
    const glassMat = makeMat(
      skin.glasses === 'visor' ? skin.accentColor : skin.glasses === 'shades' ? 0x09090b : 0x38bdf8,
      0.6,
      0.2
    );
    const gMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.11, 0.05)), glassMat);
    gMesh.position.set(0, 1.79, -0.235);
    group.add(gMesh);
  }

  // Distinct Hats / Headwear
  if (skin.hatType === 'cap' || skin.hatType === 'visor') {
    const crown = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.14, 0.48)), hatMat);
    crown.position.set(0, 2.04, 0);
    group.add(crown);
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.05, 0.22)), hatMat);
    brim.position.set(0, 1.99, -0.28);
    group.add(brim);
  } else if (skin.hatType === 'fedora' || skin.hatType === 'safari' || skin.hatType === 'cowboy') {
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.44, 0.05, 14)), hatMat);
    brim.position.set(0, 2.0, 0);
    group.add(brim);
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.27, 0.24, 12)), hatMat);
    crown.position.set(0, 2.13, 0);
    group.add(crown);
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.275, 0.275, 0.05, 12)), accentMat);
    band.position.set(0, 2.04, 0);
    group.add(band);
  } else if (skin.hatType === 'chef') {
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 12)), hatMat);
    base.position.set(0, 2.06, 0);
    group.add(base);
    const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.3, 12, 10)), hatMat);
    puff.position.set(0, 2.24, 0);
    group.add(puff);
  } else if (skin.hatType === 'wizard') {
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.48, 0.05, 14)), hatMat);
    brim.position.set(0, 2.0, 0);
    group.add(brim);
    const cone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.28, 0.62, 12)), hatMat);
    cone.position.set(0, 2.32, 0);
    group.add(cone);
  } else if (skin.hatType === 'helmet' || skin.hatType === 'knight') {
    const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.3, 12, 10)), hatMat);
    dome.position.set(0, 1.94, 0);
    group.add(dome);
    if (skin.hatType === 'knight') {
      const plume = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.2, 0.42)), accentMat);
      plume.position.set(0, 2.24, 0.04);
      group.add(plume);
    }
  } else if (skin.hatType === 'beanie') {
    const beanie = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.27, 12, 10)), hatMat);
    beanie.scale.set(1, 0.72, 1);
    beanie.position.set(0, 2.0, 0.02);
    group.add(beanie);
  } else if (skin.hatType === 'headband') {
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.49, 0.1, 0.47)), hatMat);
    band.position.set(0, 1.95, 0);
    group.add(band);
  } else if (skin.hatType === 'headset') {
    const arc = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.06, 0.12)), hatMat);
    arc.position.set(0, 2.03, 0);
    group.add(arc);
    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10));
    [-0.27, 0.27].forEach((cx) => {
      const cup = new THREE.Mesh(cupGeo, accentMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(cx, 1.79, 0);
      group.add(cup);
    });
  }

  return { group, geos, mats, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot, knifeGroup };
}
