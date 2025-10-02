const Jimp = require('jimp');
const path = require('path');

async function testJimpRead() {
    try {
        console.log('Testing Jimp image reading...');
        const imagePath = path.join(__dirname, '..', 'uploads', 'found-persons', '1759405509820-360_F_299042079_vGBD7wIlSeNl7vOevWHiL93G4koMM967.jpg');
        console.log('Image path:', imagePath);
        
        const image = await Jimp.read(imagePath);
        console.log('Successfully read image!');
        console.log('Image dimensions:', image.bitmap.width, 'x', image.bitmap.height);
        return true;
    } catch (error) {
        console.error('Error testing Jimp:', error);
        return false;
    }
}

testJimpRead().then(success => {
    if (success) {
        console.log('Jimp test passed successfully!');
    } else {
        console.log('Jimp test failed!');
    }
});