const avatarImages = {
  // Dylan
  fox: '/avatars/dylan/car.jpg',
  panda: '/avatars/dylan/mountains.jpg',
  tiger: '/avatars/dylan/stocks.jpg',
  bear: '/avatars/dylan/wolf.jpg',
  // Raina
  koala: '/avatars/raina/grass.png',
  frog: '/avatars/raina/wildflowers.png',
  rabbit: '/avatars/raina/hay.png',
  penguin: '/avatars/raina/horse.png',
  // Hunter
  black: '/avatars/hunter/black.jpg',
  grass: '/avatars/hunter/grass.jpg',
  ilia: '/avatars/hunter/ilia.jpg',
  IMG_3741: '/avatars/hunter/IMG_3741.jpg',
  // Aarav
  owl: '/avatars/aarav/img1.jpg',
  lion: '/avatars/aarav/img2.jpeg',
  dog: '/avatars/aarav/img3.jpeg',
  cat: '/avatars/aarav/img4.jpeg',
}

export function getAvatarImageById(avatarId) {
  if (Object.hasOwn(avatarImages, avatarId)) return avatarImages[avatarId]
  return undefined
}
