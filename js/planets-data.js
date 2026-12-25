/**
 * Planetary dataset and level configuration for G0381: Planet Explorer.
 * Covers all 8 planets of the Solar System with scientifically accurate attributes.
 */
(function (global) {
  'use strict';

  const PLANETS = {
    mercury: {
      id: 'mercury',
      name: 'Mercury',
      type: 'Terrestrial Planet',
      order: '1st from the Sun',
      stats: 'Diameter: 4,879 km • Moons: 0',
      radius: 30,
      colors: {
        base: '#9ca3af',
        highlight: '#d1d5db',
        shadow: '#4b5563',
        detail: '#6b7280',
        glow: 'rgba(209, 213, 219, 0.35)'
      },
      clue: 'Smallest rocky planet, covered in impact craters and closest to the Sun.',
      fact: 'Mercury orbits the Sun in just 88 Earth days and has extreme temperature swings because it has almost no atmosphere.',
      dataSample: 'Silicate Crust & Iron Core Telemetry',
      choices: ['Mercury', 'Mars', 'Venus', 'Neptune']
    },
    venus: {
      id: 'venus',
      name: 'Venus',
      type: 'Terrestrial Planet',
      order: '2nd from the Sun',
      stats: 'Diameter: 12,104 km • Moons: 0',
      radius: 36,
      colors: {
        base: '#eab308',
        highlight: '#fde68a',
        shadow: '#a16207',
        detail: '#ca8a04',
        glow: 'rgba(250, 204, 21, 0.38)'
      },
      clue: 'Shrouded in thick golden-yellow sulfuric acid clouds; hottest planet in our Solar System.',
      fact: 'Venus spins backward compared to most planets, and its dense CO2 atmosphere traps heat in a runaway greenhouse effect.',
      dataSample: 'Thick CO2 Atmosphere Reading',
      choices: ['Venus', 'Jupiter', 'Mercury', 'Saturn']
    },
    earth: {
      id: 'earth',
      name: 'Earth',
      type: 'Terrestrial Planet',
      order: '3rd from the Sun',
      stats: 'Diameter: 12,742 km • Moons: 1',
      radius: 38,
      colors: {
        base: '#2563eb',
        highlight: '#60a5fa',
        shadow: '#1e3a8a',
        detail: '#22c55e',
        glow: 'rgba(56, 189, 248, 0.45)'
      },
      clue: 'Vibrant blue oceans, green-brown landmasses, and swirling white clouds.',
      fact: 'Earth is the only known planet with liquid surface water and a nitrogen-oxygen atmosphere supporting life.',
      dataSample: 'Biosphere & Liquid Ocean Scan',
      choices: ['Earth', 'Neptune', 'Uranus', 'Mars']
    },
    mars: {
      id: 'mars',
      name: 'Mars',
      type: 'Terrestrial Planet',
      order: '4th from the Sun',
      stats: 'Diameter: 6,779 km • Moons: 2',
      radius: 33,
      colors: {
        base: '#dc2626',
        highlight: '#fb923c',
        shadow: '#7f1d1d',
        detail: '#991b1b',
        glow: 'rgba(248, 113, 113, 0.4)'
      },
      clue: 'Known as the Red Planet due to rusty iron oxide dust and bright polar ice caps.',
      fact: 'Mars is home to Olympus Mons, the largest volcano in the Solar System, standing nearly three times taller than Mount Everest.',
      dataSample: 'Iron Oxide Regolith & Ice Core',
      choices: ['Mars', 'Mercury', 'Venus', 'Jupiter']
    },
    jupiter: {
      id: 'jupiter',
      name: 'Jupiter',
      type: 'Gas Giant',
      order: '5th from the Sun',
      stats: 'Diameter: 139,820 km • Moons: 95',
      radius: 48,
      colors: {
        base: '#d97706',
        highlight: '#fdba74',
        shadow: '#78350f',
        detail: '#b45309',
        spot: '#dc2626',
        glow: 'rgba(251, 146, 60, 0.42)'
      },
      clue: 'Largest planet in the Solar System, striped with cloud bands and a Great Red Spot storm.',
      fact: 'Jupiter is more than twice as massive as all other Solar System planets combined and rotates in less than 10 hours.',
      dataSample: 'Hydrogen-Helium Storm Spectrometry',
      choices: ['Jupiter', 'Saturn', 'Venus', 'Mars']
    },
    saturn: {
      id: 'saturn',
      name: 'Saturn',
      type: 'Gas Giant',
      order: '6th from the Sun',
      stats: 'Diameter: 116,460 km • Moons: 146',
      radius: 41,
      hasRings: true,
      ringTilt: -0.35,
      colors: {
        base: '#eab308',
        highlight: '#fef08a',
        shadow: '#854d0e',
        detail: '#ca8a04',
        ring: 'rgba(253, 224, 71, 0.7)',
        glow: 'rgba(253, 224, 71, 0.4)'
      },
      clue: 'Pale gold gas giant famous for its wide, dazzling system of icy rings.',
      fact: 'Saturn has over 140 known moons and is the least dense planet—its average density is lower than liquid water.',
      dataSample: 'Ice Ring Particle Composition',
      choices: ['Saturn', 'Uranus', 'Jupiter', 'Neptune']
    },
    uranus: {
      id: 'uranus',
      name: 'Uranus',
      type: 'Ice Giant',
      order: '7th from the Sun',
      stats: 'Diameter: 50,724 km • Moons: 28',
      radius: 38,
      hasRings: true,
      ringTilt: 1.25,
      colors: {
        base: '#22d3ee',
        highlight: '#a5f3fc',
        shadow: '#0e7490',
        detail: '#06b6d4',
        ring: 'rgba(165, 243, 252, 0.45)',
        glow: 'rgba(34, 211, 238, 0.4)'
      },
      clue: 'Pale cyan-blue ice giant that spins on its side with faint vertical rings.',
      fact: 'Uranus has an extreme 98-degree axial tilt, causing its seasons to last more than 20 Earth years each.',
      dataSample: 'Methane Ice & Axial Tilt Telemetry',
      choices: ['Uranus', 'Neptune', 'Earth', 'Saturn']
    },
    neptune: {
      id: 'neptune',
      name: 'Neptune',
      type: 'Ice Giant',
      order: '8th from the Sun',
      stats: 'Diameter: 49,244 km • Moons: 16',
      radius: 38,
      colors: {
        base: '#1d4ed8',
        highlight: '#60a5fa',
        shadow: '#1e1b4b',
        detail: '#3b82f6',
        glow: 'rgba(59, 130, 246, 0.45)'
      },
      clue: 'Deep cobalt-blue ice giant swept by the fastest supersonic winds in the Solar System.',
      fact: 'Neptune was the first planet discovered using mathematical predictions before it was ever seen through a telescope.',
      dataSample: 'Supersonic Methane Wind Data',
      choices: ['Neptune', 'Uranus', 'Earth', 'Mercury']
    }
  };

  const LEVELS = {
    1: {
      id: 1,
      name: 'Level 1: Training Mode',
      subtitle: 'Inner Solar System (No Time Limit)',
      timeLimit: 0, // 0 means untimed training mode
      maxShields: 3,
      playerStart: { x: 130, y: 320 },
      instructions: 'Use Arrow Keys / WASD to fly. Approach any planet and press SPACE (or click SCAN) to identify it, and collect all Data Pods!',
      planets: [
        { id: 'mercury', x: 290, y: 165 },
        { id: 'venus', x: 540, y: 475 },
        { id: 'earth', x: 730, y: 185 },
        { id: 'mars', x: 915, y: 430 }
      ],
      dataPods: [
        { id: 'l1-pod-1', x: 225, y: 470, label: 'Solar Wind Sensor' },
        { id: 'l1-pod-2', x: 465, y: 215, label: 'Thermal Flux Log' },
        { id: 'l1-pod-3', x: 645, y: 350, label: 'Orbital Telemetry' },
        { id: 'l1-pod-4', x: 925, y: 170, label: 'Dust Spectrometer' }
      ],
      obstacles: []
    },
    2: {
      id: 2,
      name: 'Level 2: Challenge Mode',
      subtitle: 'Outer Giants & Asteroid Field',
      timeLimit: 90,
      maxShields: 3,
      playerStart: { x: 105, y: 320 },
      instructions: 'Avoid moving asteroids and defense drones! Identify all 4 Outer Giants and collect 6 Data Pods before time runs out.',
      planets: [
        { id: 'jupiter', x: 320, y: 155 },
        { id: 'saturn', x: 690, y: 165 },
        { id: 'uranus', x: 455, y: 495 },
        { id: 'neptune', x: 910, y: 455 }
      ],
      dataPods: [
        { id: 'l2-pod-1', x: 195, y: 140, label: 'Magnetosphere Pod' },
        { id: 'l2-pod-2', x: 235, y: 505, label: 'Cryo-Core Sample' },
        { id: 'l2-pod-3', x: 515, y: 300, label: 'Ring Dust Array' },
        { id: 'l2-pod-4', x: 675, y: 495, label: 'Deep Space Beacon' },
        { id: 'l2-pod-5', x: 895, y: 145, label: 'Gravity Wave Log' },
        { id: 'l2-pod-6', x: 960, y: 310, label: 'Methane Spectrum' }
      ],
      obstacles: [
        { type: 'asteroid', x: 355, y: 330, vx: 135, vy: 110, radius: 26, rotSpeed: 1.4 },
        { type: 'asteroid', x: 590, y: 230, vx: -145, vy: 125, radius: 28, rotSpeed: -1.2 },
        { type: 'asteroid', x: 805, y: 365, vx: -120, vy: -140, radius: 25, rotSpeed: 1.7 },
        { type: 'drone', x: 450, y: 110, vx: 0, vy: 155, radius: 23, rotSpeed: 2.6, patrol: { minY: 95, maxY: 545 } },
        { type: 'drone', x: 785, y: 530, vx: 0, vy: -165, radius: 23, rotSpeed: -2.6, patrol: { minY: 95, maxY: 545 } }
      ]
    }
  };

  global.GameData = {
    PLANETS,
    LEVELS
  };
})(window);
