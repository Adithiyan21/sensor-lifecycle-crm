// The three explorer scenes and where each of our six real products sits.
// mount: world position of the bracket   dir: surface normal (sensor lifts out along it)
// lift: how far it travels at full spread  view: camera offset from the sensor when zoomed in
// type: which procedural body to draw       cone: PIR scan cone aimed at coneTarget

export const SCENES = {
  parking: {
    id: 'parking',
    label: 'Car Parking',
    title: 'Basement car park',
    photo: 'car',
    subtitle: 'Bay occupancy, ramp, shutter & air',
    blurb:
      'A car drives down the ramp and parks. Bay occupancy, the entry ramp, the shutter gate and the basement air are all monitored.',
    camera: { position: [9, 6.5, 11], target: [0, 1.4, 2] },
    sensors: [
      { id: 'park-cs100', code: 'CS100', type: 'parking', place: 'Ceiling above the bay', mount: [0, 3.08, 0.2], dir: [0, -1, 0], lift: 1.0, view: [1.9, -0.5, 1.9] },
      { id: 'park-ms100', code: 'MS100', type: 'motion', place: 'Entry ramp wall', mount: [-2.38, 2.2, 6.2], dir: [1, 0, 0], lift: 1.0, view: [1.9, 0.5, 1.9], cone: true, coneTarget: [0.6, 0.6, 6.4] },
      { id: 'park-ds100', code: 'DS100', type: 'door', place: 'Shutter gate frame', mount: [2.42, 2.4, 9], dir: [-1, 0, 0], lift: 0.9, view: [-1.6, 0.3, 1.7] },
      { id: 'park-gl100', code: 'GL100', type: 'gas', place: 'Basement wall', mount: [-2.4, 0.7, -3.88], dir: [0, 0, 1], lift: 1.0, view: [2.0, 0.5, 1.3] },
    ],
  },
  bike: {
    id: 'bike',
    label: 'Bike Gate',
    title: 'Gated two-wheeler parking',
    photo: 'bike',
    subtitle: 'Gate, approach & slot sensing',
    blurb:
      'The gate opens, a motorbike rides in and stops in its slot. The gate, the approach and the slot itself are all sensed.',
    camera: { position: [7.5, 4.8, 8.5], target: [0, 0.9, 0.6] },
    sensors: [
      { id: 'bike-ms100', code: 'MS100', type: 'motion', place: 'Gate pillar', mount: [-1.75, 1.92, 3], dir: [0, 1, 0], lift: 0.9, view: [1.5, 0.6, 1.7], cone: true, coneTarget: [0, 0, 6.5] },
      { id: 'bike-ds100', code: 'DS100', type: 'door', place: 'Gate leaf & pillar', mount: [1.56, 1.05, 3], dir: [-1, 0, 0], lift: 0.8, view: [-1.2, 0.4, 1.6] },
      { id: 'bike-cs100', code: 'CS100', type: 'parking', place: 'Bike slot post', mount: [0, 0.66, -2.79], dir: [0, 0, 1], lift: 0.9, view: [1.5, 0.5, 1.5] },
    ],
  },
  building: {
    id: 'building',
    label: 'Building',
    title: 'Restaurant & hotel cutaway',
    photo: 'industry-factory',
    subtitle: 'Kitchen, cold room, pumps & doors',
    blurb:
      'A small restaurant-hotel rises floor by floor. Kitchen, cold room, pump room, main door and corridor each have the right sensor.',
    camera: { position: [11, 8.5, 13.5], target: [0, 3.4, 0] },
    sensors: [
      { id: 'bld-gl100', code: 'GL100', type: 'gas', place: 'Kitchen (1st floor)', mount: [-2.6, 3.25, -2.9], dir: [0, 0, 1], lift: 1.0, view: [1.8, 0.4, 1.2] },
      { id: 'bld-ts200', code: 'TS200', type: 'temp', place: 'Cold room (1st floor)', mount: [2.7, 4.1, -2.9], dir: [0, 0, 1], lift: 1.0, view: [-1.7, 0.3, 1.2] },
      { id: 'bld-ps300', code: 'PS300', type: 'pressure', place: 'Pump room (ground)', mount: [3.0, 1.0, -2.66], dir: [0, 0, 1], lift: 0.9, view: [-1.6, 0.5, 1.1] },
      { id: 'bld-ds100', code: 'DS100', type: 'door', place: 'Main door', mount: [-3.9, 2.12, 1.1], dir: [1, 0, 0], lift: 0.9, view: [1.6, -0.2, 1.2] },
      { id: 'bld-ms100', code: 'MS100', type: 'motion', place: 'Ground-floor corridor', mount: [0, 2.48, 0.6], dir: [0, -1, 0], lift: 0.9, view: [1.5, -0.6, 1.6], cone: true, coneTarget: [0, 0, 1.6] },
    ],
  },
}

export const SCENE_ORDER = ['parking', 'bike', 'building']
