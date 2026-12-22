// Dimensions in metres. halfWidth is the distance from the centerline to a tire center.
export const profiles = {
  suv: {id:'suv', name:'Coast SUV', radius:.412, halfWidth:.922, halfBase:1.392, travel:.074, collision:.98, lead:1.31, eye:1.55, grip:1, limit:22, acceleration:8.5},
  monster: {id:'monster', name:'Monster truck', radius:.79, halfWidth:1.37, halfBase:1.69, travel:.29, collision:1.67, lead:1.55, eye:2.25, grip:1.04, limit:23, acceleration:9.2},
  trophy: {id:'trophy', name:'Trophy truck', radius:.585, halfWidth:1.14, halfBase:1.56, travel:.21, collision:1.33, lead:1.44, eye:1.84, grip:1.12, limit:24, acceleration:9.6}
};
