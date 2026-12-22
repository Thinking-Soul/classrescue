
export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Method not allowed"
        });
    }

    try {
        const { message } = req.body || {};

        if (!message || typeof message !== "string") {
            return res.status(400).json({
                error: "Please enter a disruption message."
            });
        }

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                error: "Gemini API key is missing."
            });
        }

        const prompt = `
You are an intelligent college timetable assistant.

Understand this disruption:
"${message}"

The college timetable operates from 10:00 to 13:00.

Extract the unavailable teacher or room and its unavailable period.

Return ONLY JSON in this format:

{
  "understood": true,
  "resource": "Patil",
  "resource_type": "teacher",
  "problem": "unavailable",
  "start_time": 11,
  "end_time": 13,
  "question": ""
}

If information is unclear, return:

{
  "understood": false,
  "resource": "",
  "resource_type": "",
  "problem": "",
  "start_time": null,
  "end_time": null,
  "question": "What information needs clarification?"
}

Do not invent missing information.
`;

        const response = await fetch(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }],
                    generationConfig: {
                        responseMimeType: "application/json"
                    }
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            console.error("Gemini error:", data);

            return res.status(502).json({
                error: "Gemini API request failed."
            });
        }

        const generatedText =
            data.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!generatedText) {
            return res.status(502).json({
                error: "Gemini returned no response."
            });
        }

        const result = JSON.parse(generatedText);

        return res.status(200).json(result);

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            error: "Unable to analyze disruption."
        });
    }
}
