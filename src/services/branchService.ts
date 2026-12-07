import type { CollegeBranch, BranchConfig } from '../types';

export const BRANCH_CONFIGS: Record<CollegeBranch, BranchConfig> = {
  CSE: {
    id: 'CSE',
    name: 'CSE',
    fullName: 'Computer Science & Eng',
    color: '#00E5FF', // Spider-Verse Cyan
    bgLight: 'bg-[#ECFEFF]',
    badgeColor: 'bg-[#00E5FF] text-black',
    textColor: 'text-cyan-950',
    emoji: '💻',
    icon: 'terminal',
    themeTag: 'ISSUE #CSE // 3 AM COMMITS & ZERO SLEEP',
    motto: 'LeetCode grinders, hackathon caffeine & Channasandra traffic',
    prompts: [
      'Who in RNSIT CSE is breaking hearts faster than their LeetCode streak?',
      'Spill the worst Pantheon group project ghoster in CSE',
      'Confess to that cute CSE coder sitting near the back row in Admin Block',
      'CSE lab attendance hack that faculty still have not caught...',
    ],
  },
  AIML: {
    id: 'AIML',
    name: 'AIML',
    fullName: 'AI & Machine Learning',
    color: '#22C55E', // Pop-Art Acid Green
    bgLight: 'bg-[#F0FDF4]',
    badgeColor: 'bg-[#22C55E] text-black',
    textColor: 'text-emerald-950',
    emoji: '🤖',
    icon: 'cpu',
    themeTag: 'NEURAL_COMIX // TENSOR v4.2 [OVERFITTED]',
    motto: 'Training neural nets and hallucinating campus relationships',
    prompts: [
      'Confess to the RNSIT AIML student who spent 6 hours fine-tuning weights',
      'The biggest lie an AIML student put on their placement resume...',
      'Who in AIML is secretly getting ChatGPT to carry their whole viva?',
      'Spill the unhinged drama from the Python / ML lab!',
    ],
  },
  ECE: {
    id: 'ECE',
    name: 'ECE',
    fullName: 'Electronics & Communication',
    color: '#FF2A4D', // Comic Crimson Red
    bgLight: 'bg-[#FFF1F2]',
    badgeColor: 'bg-[#FF2A4D] text-white',
    textColor: 'text-red-950',
    emoji: '⚡',
    icon: 'zap',
    themeTag: 'HIGH VOLTAGE: 240V // ZAP! CIRCUIT LIVE',
    motto: 'Burnt resistors, oscilloscope tears & high voltage RNSIT drama',
    prompts: [
      'ECE breadboard smoked up again and I blamed my lab partner',
      'To that person in RNSIT ECE: drop your Instagram right now',
      'ECE internal marks got me questioning my entire engineering arc',
      'The wild truth about who shorted the lab multimeter...',
    ],
  },
  ISE: {
    id: 'ISE',
    name: 'ISE',
    fullName: 'Information Science & Eng',
    color: '#FFE600', // Pop-Art Canary Yellow
    bgLight: 'bg-[#FEFCE8]',
    badgeColor: 'bg-[#FFE600] text-black',
    textColor: 'text-amber-950',
    emoji: '📊',
    icon: 'database',
    themeTag: 'SQL COMICS: SELECT * FROM rnsit_tea;',
    motto: 'Chilling harder than CSE with peak RNSIT placements',
    prompts: [
      'ISE is actually cooler than CSE at RNSIT and everyone knows it',
      'Confessing to the quiet ISE topper who always saves our notes',
      'Who caused that huge drama during hackathon registrations?',
      'Spill the tea on the ISE vs CSE eternal RNSIT rivalry',
    ],
  },
  MECH: {
    id: 'MECH',
    name: 'MECH',
    fullName: 'Mechanical Engineering',
    color: '#FF6B00', // Action Blaze Orange
    bgLight: 'bg-[#FFF7ED]',
    badgeColor: 'bg-[#FF6B00] text-white',
    textColor: 'text-orange-950',
    emoji: '⚙️',
    icon: 'wrench',
    themeTag: 'WORKSHOP COMICS // TORQUE 9000 RPM // BAM!',
    motto: 'Grease on hands, workshop legends & pure RNSIT brotherhood',
    prompts: [
      'RNSIT MECH guys: are you all down bad or just surviving internals?',
      'The legend of the MECH workshop lathe machine incident...',
      'To that person from another block who smiled near the workshop',
      'MECH attendance vs reality is comic-book villain origin story',
    ],
  },
  CIVIL: {
    id: 'CIVIL',
    name: 'CIVIL',
    fullName: 'Civil Engineering',
    color: '#A855F7', // Comic Violet
    bgLight: 'bg-[#FAF5FF]',
    badgeColor: 'bg-[#A855F7] text-white',
    textColor: 'text-purple-950',
    emoji: '🏛️',
    icon: 'building',
    themeTag: 'BLUEPRINT ISSUE // THEODOLITE ANGLE 45°',
    motto: 'Surveying all RNSIT campus drama from the top floor',
    prompts: [
      'Civil surveying camp was not about surveying at all...',
      'Confessing to that senior in Civil who owns Pantheon sports fest',
      'The concrete lab test results that everyone faked',
    ],
  },
  CAMPUS: {
    id: 'CAMPUS',
    name: 'CAMPUS',
    fullName: 'RNSIT General Campus',
    color: '#FF1E6E', // Hot Pop-Art Magenta
    bgLight: 'bg-[#FFF0F6]',
    badgeColor: 'bg-[#FF1E6E] text-white',
    textColor: 'text-pink-950',
    emoji: '💥',
    icon: 'message',
    themeTag: 'RNSIT CANTEEN SLIP #01 // CHAI + SPICY TEA',
    motto: 'RR Nagar canteen gossip, Pantheon crushes & library lore',
    prompts: [
      'Who is your RNSIT crush that has you completely down bad?',
      'Spill the unhinged canteen / Nescafe drama right now',
      'What is the wildest Pantheon or Parichay rumor spreading across campus?',
      'To the person who accidentally swapped umbrellas near the RNSIT library...',
    ],
  },
};

export const COLLEGE_YEARS = [
  'All Years',
  '1st Year (Freshers)',
  '2nd Year (Sophomores)',
  '3rd Year (Juniors)',
  'Final Year (Seniors)',
  'Faculty & Staff',
];

export function getBranchStyles(branch: CollegeBranch) {
  const config = BRANCH_CONFIGS[branch] || BRANCH_CONFIGS.CAMPUS;
  return {
    ...config,
    borderStyle: 'border-4 border-black shadow-[6px_6px_0px_0px_#000]',
    cardBackground: config.bgLight,
  };
}
