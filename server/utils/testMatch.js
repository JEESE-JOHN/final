const path = require('path');
const { compareFaces } = require('./faceRecognition');

async function testSpecificImages() {
    const missingImage = path.join(__dirname, '..', 'uploads', 'missing-persons', '1759405465407-360_F_299042079_vGBD7wIlSeNl7vOevWHiL93G4koMM967.jpg');
    const foundImage = path.join(__dirname, '..', 'uploads', 'found-persons', '1759405509820-360_F_299042079_vGBD7wIlSeNl7vOevWHiL93G4koMM967.jpg');
    
    console.log('Testing specific images:');
    console.log('Missing:', missingImage);
    console.log('Found:', foundImage);
    
    const similarity = await compareFaces(missingImage, foundImage);
    console.log('Similarity score:', similarity);
}

testSpecificImages().catch(console.error);