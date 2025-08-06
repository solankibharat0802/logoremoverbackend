const express = require('express');
const admin = require('firebase-admin');
const cors = require('cors');
const bodyParser = require('body-parser');
const fetch = require('node-fetch'); // Import node-fetch for making HTTP requests

// --- Firebase Admin SDK Initialization ---
// IMPORTANT: Replace with your Firebase Service Account Key JSON
// You will download this from Firebase Console -> Project settings -> Service accounts
// For security, store this in an environment variable or a secure config file.
// For local testing, you can place the JSON content directly here (NOT recommended for production).
const serviceAccount = require('./serviceAccountKey.json'); // Path to your downloaded key

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const app = express();

// --- Middleware ---
app.use(cors()); // Enable CORS for all origins (adjust for production)
app.use(bodyParser.json()); // Parse JSON request bodies

// --- SerpApi Configuration ---
// IMPORTANT: Replace 'YOUR_SERPAPI_API_KEY' with your actual SerpApi API key.
// Get your key from https://serpapi.com/dashboard
const SERPAPI_API_KEY = '3a33ee8557c9c1aa0d4d5a0a29e228ebc9a251b4cf01327b06f18002111a3ae3'; 

// --- API Routes ---

// Route to save user topics (kept for completeness, though buttons removed from frontend)
app.post('/api/saveTopics', async (req, res) => {
  const { userId, appId, topics, productName } = req.body;

  if (!userId || !appId || topics === undefined || productName === undefined) {
    return res.status(400).json({ message: 'Missing required fields: userId, appId, topics, productName' });
  }

  try {
    const docRef = db.collection('artifacts').doc(appId)
                     .collection('users').doc(userId)
                     .collection('thumbnailGenerator').doc('data');

    await docRef.set({
      topics: topics,
      productName: productName,
      timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
    res.status(200).json({ message: 'Topics saved successfully!' });
  } catch (error) {
    console.error('Error saving topics:', error);
    res.status(500).json({ message: 'Failed to save topics', error: error.message });
  }
});

// Route to load user topics (kept for completeness, though buttons removed from frontend)
app.get('/api/loadTopics', async (req, res) => {
  const { userId, appId } = req.query;

  if (!userId || !appId) {
    return res.status(400).json({ message: 'Missing required query parameters: userId, appId' });
  }

  try {
    const docRef = db.collection('artifacts').doc(appId)
                     .collection('users').doc(userId)
                     .collection('thumbnailGenerator').doc('data');

    const docSnap = await docRef.get();

    if (docSnap.exists) {
      res.status(200).json(docSnap.data());
    } else {
      res.status(404).json({ message: 'No topics found for this user.' });
    }
  } catch (error) {
    console.error('Error loading topics:', error);
    res.status(500).json({ message: 'Failed to load topics', error: error.message });
  }
});

// New route to search for an image using SerpApi
app.get('/api/searchImage', async (req, res) => {
  const { topic } = req.query;

  if (!topic) {
    return res.status(400).json({ message: 'Missing topic query parameter.' });
  }

  if (SERPAPI_API_KEY === 'YOUR_SERPAPI_API_KEY' || !SERPAPI_API_KEY) {
    console.error("SerpApi API key is not configured in backend/server.js");
    return res.status(500).json({ message: 'SerpApi API key is not configured.' });
  }

  try {
    const query = `${topic} YouTube thumbnail background`;
    const serpApiUrl = `https://serpapi.com/search.json?q=${encodeURIComponent(query)}&tbm=isch&api_key=${SERPAPI_API_KEY}`;

    const response = await fetch(serpApiUrl);
    const data = await response.json();

    if (data.images_results && data.images_results.length > 0) {
      // Return the URL of the first image result
      res.status(200).json({ imageUrl: data.images_results[0].original });
    } else {
      res.status(404).json({ message: 'No relevant images found for this topic.' });
    }
  } catch (error) {
    console.error('Error searching for image:', error);
    res.status(500).json({ message: 'Failed to search for image', error: error.message });
  }
});

// Basic health check route
app.get('/', (req, res) => {
  res.send('Thumbnail Generator Backend is running!');
});

// --- Start Server ---
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});