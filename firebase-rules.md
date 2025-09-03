# Firestore Security Rules

These are the security rules for the LO&FO application. Copy these rules to your Firebase Console under Firestore Database > Rules.

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper functions
    function isAuthenticated() {
      return request.auth != null;
    }
    
    function isOwner(userId) {
      return request.auth.uid == userId;
    }
    
    // Validates missing person report data
    function isValidMissingPersonReport() {
      let requiredFields = [
        'fullName',
        'age',
        'lastSeenLocation',
        'description',
        'reportedAt',
        'reportedBy'
      ];
      
      return request.resource.data.keys().hasAll(requiredFields)
        && request.resource.data.fullName is string
        && request.resource.data.age is number
        && request.resource.data.lastSeenLocation is string
        && request.resource.data.description is string
        && request.resource.data.reportedAt is timestamp
        && request.resource.data.reportedBy is string;
    }
    
    // Validates found person report data
    function isValidFoundPersonReport() {
      let requiredFields = [
        'locationFound',
        'description',
        'currentStatus',
        'reportedAt',
        'reportedBy'
      ];
      
      return request.resource.data.keys().hasAll(requiredFields)
        && request.resource.data.locationFound is string
        && request.resource.data.description is string
        && request.resource.data.currentStatus is string
        && request.resource.data.reportedAt is timestamp
        && request.resource.data.reportedBy is string;
    }

    // Rules for missing persons collection
    match /missingPersons/{document=**} {
      allow read: if true; // Anyone can read missing person reports
      
      allow create: if isAuthenticated()
        && isOwner(request.resource.data.reportedBy)
        && isValidMissingPersonReport();
      
      allow update: if isAuthenticated()
        && isOwner(resource.data.reportedBy)
        && isValidMissingPersonReport();
      
      allow delete: if isAuthenticated()
        && isOwner(resource.data.reportedBy);
    }
    
    // Rules for found persons collection
    match /foundPersons/{document=**} {
      allow read: if true; // Anyone can read found person reports
      
      allow create: if isAuthenticated()
        && isOwner(request.resource.data.reportedBy)
        && isValidFoundPersonReport();
      
      allow update: if isAuthenticated()
        && isOwner(resource.data.reportedBy)
        && isValidFoundPersonReport();
      
      allow delete: if isAuthenticated()
        && isOwner(resource.data.reportedBy);
    }
    
    // Rules for matches collection
    match /matches/{document=**} {
      allow read: if isAuthenticated(); // Only authenticated users can read matches
      
      allow create: if isAuthenticated()
        && request.resource.data.keys().hasAll(['missingPersonId', 'foundPersonId', 'status', 'createdAt'])
        && request.resource.data.status in ['pending', 'confirmed', 'rejected'];
      
      allow update: if isAuthenticated()
        && (isOwner(resource.data.missingReportUserId) || isOwner(resource.data.foundReportUserId))
        && request.resource.data.status in ['pending', 'confirmed', 'rejected'];
      
      allow delete: if false; // Matches should never be deleted, only status updated
    }
    
    // Rules for user profiles
    match /users/{userId} {
      allow read: if isAuthenticated();
      allow write: if isAuthenticated() && isOwner(userId);
    }
  }
}
```

## Rule Explanations

1. **Missing Persons Collection**
   - Anyone can read missing person reports (to help find missing people)
   - Only authenticated users can create reports
   - Only the report creator can update or delete their own reports
   - All reports must include required fields and correct data types

2. **Found Persons Collection**
   - Anyone can read found person reports
   - Only authenticated users can create reports
   - Only the report creator can update or delete their own reports
   - All reports must include required fields and correct data types

3. **Matches Collection**
   - Only authenticated users can read matches
   - Only authenticated users can create matches
   - Only the users involved in the match can update it
   - Matches cannot be deleted, only updated with different statuses
   - Status must be one of: 'pending', 'confirmed', or 'rejected'

4. **User Profiles**
   - Only authenticated users can read user profiles
   - Users can only write to their own profile

## How to Apply These Rules

1. Go to your Firebase Console (https://console.firebase.google.com)
2. Select your project
3. Navigate to Firestore Database
4. Click on the "Rules" tab
5. Copy the rules between the ```javascript``` markers
6. Paste them into the rules editor
7. Click "Publish"

## Security Best Practices

1. **Data Validation**
   - All required fields are checked
   - Data types are validated
   - Enum values are restricted

2. **Authentication**
   - All write operations require authentication
   - Sensitive operations require specific user ownership

3. **Access Control**
   - Public read access where needed (missing/found reports)
   - Restricted write access to owners only
   - No delete access for matches

4. **Data Integrity**
   - Required fields enforced
   - Valid status values enforced
   - Timestamps required for tracking

Remember to test these rules thoroughly before deploying to production. You can use the Firebase Console's simulator to test different scenarios.
