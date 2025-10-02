const fs = require('fs');
const path = require('path');

// Simple test to debug the getFormData function
function testGetFormData() {
  console.log('Testing getFormData function...');
  
  const folderPath = path.join(__dirname, '..', 'uploads', 'matches');
  console.log('Folder path:', folderPath);
  
  if (!fs.existsSync(folderPath)) {
    console.log('Folder does not exist');
    return;
  }
  
  const allFiles = fs.readdirSync(folderPath);
  console.log('All files:', allFiles);
  
  const jsonFiles = allFiles.filter(file => file.endsWith('.json'));
  console.log('JSON files:', jsonFiles);
  
  for (const file of jsonFiles) {
    console.log(`\nProcessing file: ${file}`);
    const filePath = path.join(folderPath, file);
    
    try {
      const rawContent = fs.readFileSync(filePath, 'utf8');
      console.log('Raw content length:', rawContent.length);
      
      const fileData = JSON.parse(rawContent);
      console.log('Parsed data keys:', Object.keys(fileData));
      console.log('Has missingPerson:', !!fileData.missingPerson);
      console.log('Has foundPerson:', !!fileData.foundPerson);
      
      if (fileData.missingPerson) {
        console.log('Missing person name:', fileData.missingPerson.fullName);
      }
      
      if (fileData.foundPerson) {
        console.log('Found person location:', fileData.foundPerson.locationFound);
      }
      
    } catch (error) {
      console.error('Error processing file:', error);
    }
  }
}

testGetFormData();