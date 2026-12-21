// Company branding for the 3D scene.
// Each product becomes a logo tile in its brand colour; Santa grabs them one by one and drops them in his sack,
// then reaches in and pulls out "IT’S CHRISTMAS". Rebuilding isn't needed after editing this file.
//   name:  shown in the heist scenes and credits
//   logo:  image in /public/logos (its own background colour becomes the tile's face)
//   color: brand hex, used for the tile's rim, the scene title and the confetti
//   line:  the scene's one-liner on the sign-in page
export const PRODUCTS = [
  { name: 'VXP', logo: '/logos/vxp.png', color: '#17a835', line: 'The first grab. Santa spots it floating in the pile and goes straight in.' },
  { name: 'Blocks', logo: '/logos/blocks.png', color: '#17a8e5', line: 'Second grab, chunkier. He twirls on the way back anyway.' },
  { name: 'Interior Company', logo: '/logos/inco.png', color: '#f27869', line: 'The big one. It barely fits through the neck of the sack.' },
  { name: 'Scout', logo: '/logos/scout.png', color: '#f27869', line: 'Found it. Scout was never going to stay hidden for long.' },
  // no hex was given for Majestic: this blue is taken from its logo
  { name: 'Majestic', logo: '/logos/majestic.png', color: '#4a86f7', line: 'In it goes, with a little bow. Majestic, obviously.' },
  { name: 'Designesto', logo: '/logos/designesto.png', color: '#ff6c0a', line: 'Last one in. The sack is full and nobody saw a thing.' },
];
