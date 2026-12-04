import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url))

// Install icons use the square brand source. The transparent in-app logo is a separate asset.
await sharp(`${publicDirectory}logo.jpg`)
  .extract({ left: 125, top: 45, width: 1000, height: 1000 })
  .resize(700, 700)
  .png({ compressionLevel: 9 })
  .toFile(`${publicDirectory}app-icon-source.png`)
