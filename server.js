const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const OpenAI = require('openai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Initialize OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'mock-key-for-development'
});

// Mock script generation (fallback when no API key)
function generateMockScript(topic, tone, duration, audience, keyPoints) {
  const tones = {
    professional: "professional and informative",
    casual: "casual and conversational", 
    educational: "educational and explanatory",
    entertaining: "entertaining and engaging",
    inspirational: "inspirational and motivational"
  };

  return `
# ${topic} - Podcast Script

**Duration:** ${duration} minutes  
**Tone:** ${tones[tone] || 'professional'}  
**Audience:** ${audience}

## Introduction (2 minutes)
"Welcome to today's episode! I'm excited to dive into ${topic} with you. Whether you're ${audience}, this episode has something valuable for everyone."

## Main Content (${duration - 4} minutes)
${keyPoints ? `Today we'll be covering: ${keyPoints}` : 'Let\'s explore the key aspects of this fascinating topic.'}

### Key Discussion Points:
- Understanding the core principles
- Real-world applications and examples  
- Future trends and developments
${keyPoints ? keyPoints.split(',').map(point => `- ${point.trim()}`).join('\n') : ''}

## Conclusion (2 minutes)
"To wrap up, remember that ${topic} offers incredible opportunities. Thank you for joining me today!"

## Production Notes:
- Maintain ${tone} tone throughout
- Include natural pauses for emphasis
- Add appropriate sound effects
- Keep energy level consistent
  `;
}

// API endpoint for script generation
app.post('/api/generate-script', async (req, res) => {
  try {
    const { topic, tone, duration, audience, keyPoints } = req.body;

    if (!topic) {
      return res.status(400).json({ error: 'Topic is required' });
    }

    // Check if we have a valid OpenAI API key
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your_openai_api_key_here') {
      // Use mock generation if no API key
      const mockScript = generateMockScript(topic, tone, duration, audience, keyPoints);
      return res.json({ script: mockScript, source: 'mock' });
    }

    // Use OpenAI API for real generation
    const prompt = `Generate a podcast script about "${topic}" with the following specifications:
    - Tone: ${tone}
    - Duration: ${duration} minutes
    - Target audience: ${audience}
    ${keyPoints ? `- Key points to include: ${keyPoints}` : ''}
    
    Please structure it with clear sections (Introduction, Main Content, Conclusion) and include timing notes.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are a professional podcast script writer. Create engaging, well-structured podcast scripts with appropriate timing markers and production notes."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: 2000,
      temperature: 0.7
    });

    const script = completion.choices[0].message.content;
    res.json({ script, source: 'openai' });

  } catch (error) {
    console.error('Error generating script:', error);
    
    // Fallback to mock generation on error
    const { topic, tone, duration, audience, keyPoints } = req.body;
    const mockScript = generateMockScript(topic, tone, duration, audience, keyPoints);
    res.json({ script: mockScript, source: 'fallback' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    hasOpenAIKey: !!(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your_openai_api_key_here')
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('OpenAI API Key Status:', 
    process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY !== 'your_openai_api_key_here' 
      ? 'Configured' 
      : 'Using mock generation'
  );
});
