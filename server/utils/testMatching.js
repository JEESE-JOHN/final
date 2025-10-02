const path = require('path');
const fs = require('fs');
const { compareFaces } = require('./faceRecognition');

async function testMatching() {
    // Clear matches folder
    const matchesPath = path.join(__dirname, '..', 'uploads', 'matches');
    fs.readdirSync(matchesPath).forEach(file => {
        fs.unlinkSync(path.join(matchesPath, file));
    });
    console.log('Cleared matches folder');

    // Get all missing persons images
    const missingPath = path.join(__dirname, '..', 'uploads', 'missing-persons');
    const missingImages = fs.readdirSync(missingPath)
        .filter(file => file.endsWith('.jpg') || file.endsWith('.jpeg') || file.endsWith('.png'));

    // Get all found persons images
    const foundPath = path.join(__dirname, '..', 'uploads', 'found-persons');
    const foundImages = fs.readdirSync(foundPath)
        .filter(file => file.endsWith('.jpg') || file.endsWith('.jpeg') || file.endsWith('.png'));

    console.log('Found images to compare:', {
        missing: missingImages.length,
        found: foundImages.length
    });

    // Compare each missing person with each found person
    for (const missingImg of missingImages) {
        const missingImgPath = path.join(missingPath, missingImg);
        const missingId = missingImg.split('-')[0];

        for (const foundImg of foundImages) {
            const foundImgPath = path.join(foundPath, foundImg);
            const foundId = foundImg.split('-')[0];

            console.log('Comparing:', {
                missing: missingImg,
                found: foundImg
            });

            const similarity = await compareFaces(missingImgPath, foundImgPath);
            console.log('Similarity:', similarity);

            if (similarity >= 0.50) {
                console.log('Found match!');

                // Create match record
                const matchId = `${missingId}-${foundId}`;
                const matchData = {
                    id: matchId,
                    missingPersonId: missingId,
                    foundPersonId: foundId,
                    similarity: similarity,
                    status: 'pending',
                    createdAt: new Date().toISOString(),
                    missingImage: missingImg,
                    foundImage: foundImg
                };

                // Save match record
                const matchPath = path.join(matchesPath, `${matchId}.json`);
                fs.writeFileSync(matchPath, JSON.stringify(matchData, null, 2));
                console.log('Created match:', matchId);
            }
        }
    }
}

testMatching().catch(console.error);