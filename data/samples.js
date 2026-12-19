/*
 * Three synthetic teacher handouts written for PlainPage's demos.
 * They are not copied from any textbook or worksheet.
 */
(function (root) {
  'use strict';

  var SAMPLES = [
    {
      id: 'photosynthesis',
      label: 'Grade 8 · Science',
      short: 'Photosynthesis',
      glossary: {
        'thylakoids': 'small green discs inside a chloroplast where light is caught',
        'calvin cycle': 'the set of steps that uses carbon dioxide to make glucose'
      },
      text: [
        'PHOTOSYNTHESIS',
        '',
        'Plants are able to utilize light energy from the sun in order to make their own food in a process that is called photosynthesis. This process occurs in the chloroplasts, which are organelles located inside the cells of the leaves, and these organelles contain a green pigment called chlorophyll that is responsible for absorbing light energy. During photosynthesis, plants utilize carbon dioxide and water in order to produce glucose and oxygen, and the oxygen is subsequently released into the atmosphere through tiny openings in the leaves called stomata.',
        '',
        'WHY IT MATTERS',
        '',
        'Photosynthesis is important because it provides approximately 90 percent of the oxygen that animals and humans require in order to survive, and it is also the foundation of most food chains on Earth. The glucose that is produced is utilized by the plant for energy and growth, and a large number of animals obtain their energy by eating the plants or by eating other animals that eat the plants.',
        '',
        'LIGHT AND DARK REACTIONS',
        '',
        'The process consists of two stages. The light reactions occur in the thylakoids and require light energy, water and chlorophyll, and they produce oxygen and chemical energy. The dark reactions, which are also called the Calvin cycle, do not require light directly, and they utilize carbon dioxide and the chemical energy from the light reactions in order to produce glucose.',
        '',
        'REVIEW QUESTIONS',
        '',
        '1. What are the reactants and products of photosynthesis?',
        '2. Why is photosynthesis important for animals?'
      ].join('\n')
    },
    {
      id: 'water-cycle',
      label: 'Grade 5 · Science',
      short: 'The Water Cycle',
      glossary: {
        'water cycle': 'the way water moves from the Earth to the sky and back again',
        'clouds': 'masses of tiny water drops floating in the sky'
      },
      text: [
        'THE WATER CYCLE',
        '',
        'The water cycle is the way water moves from the Earth to the sky and back again. The sun heats up water in oceans, lakes and rivers, and the water changes into a gas called water vapor in a process that is called evaporation. When the water vapor rises into the air it cools down and turns back into tiny drops of water, and this process is called condensation.',
        '',
        'CLOUDS AND RAIN',
        '',
        'The tiny drops join together in order to make clouds. When the drops get too heavy, they fall back to the ground as rain, snow, sleet or hail, and this is called precipitation. A large number of drops land in rivers and streams that flow back to the ocean, and some of the water soaks into the ground and becomes groundwater.',
        '',
        'WHY IT MATTERS',
        '',
        'The water cycle is important, because it provides approximately 90 percent of the fresh water that people, plants and animals require in order to live. Water that evaporates from the leaves of plants is called transpiration, and it is an additional way that water moves into the air.'
      ].join('\n')
    },
    {
      id: 'burns',
      label: 'Grade 7 · Health',
      short: 'First aid for burns',
      glossary: {
        'burn': 'an injury to the skin caused by heat, chemicals, electricity or the sun',
        'swelling': 'the puffy look a part of the body gets after an injury'
      },
      text: [
        'FIRST AID FOR BURNS',
        '',
        'A burn is an injury to the skin that is caused by heat, chemicals, electricity or the sun. Burns are able to happen at home, at school or outdoors, and it is important to know what to do in order to help someone who is injured.',
        '',
        'WHAT TO DO',
        '',
        '- Stop the burning by removing the person from the heat source, and remove any jewelry or tight clothing in order to prevent swelling.',
        '- Cool the burn with cool running water for approximately 20 minutes, and do not use ice, butter or toothpaste on the burn.',
        '- Cover the burn loosely with a clean dressing or a clean cloth, and do not break any blisters.',
        '- Call 119 if the burn is large, deep, or on the face, hands or a joint, and keep the person warm while you wait for help.',
        '',
        'WHEN TO GET HELP',
        '',
        'You should obtain medical help immediately if a burn is larger than the size of the person\'s palm. Get help right away too if the person has a fever or difficulty breathing. However, small sunburns can frequently be treated at home by drinking sufficient water and using a moisturizer.'
      ].join('\n')
    }
  ];

  root.PLAINPAGE_SAMPLES = SAMPLES;
  if (typeof module !== 'undefined' && module.exports) module.exports = SAMPLES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
