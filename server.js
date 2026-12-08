require("dotenv").config();

const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

let accessToken = null;
let tokenExpiry = 0;

async function getAccessToken() {
    if (accessToken && Date.now() < tokenExpiry) {
        return accessToken;
    }

    const response = await fetch(
        "https://id.kick.com/oauth/token",
        {
            method: "POST",
            headers: {
                "Content-Type":
                    "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                grant_type: "client_credentials",
                client_id: process.env.KICK_CLIENT_ID,
                client_secret: process.env.KICK_CLIENT_SECRET
            })
        }
    );

    if (!response.ok) {
        throw new Error("Kick authentication failed");
    }

    const data = await response.json();

    accessToken = data.access_token;
    tokenExpiry =
        Date.now() + (data.expires_in - 60) * 1000;

    return accessToken;
}

let cachedStatus = null;
let lastCheck = 0;

app.get("/api/live", async (req, res) => {
    try {
        if (cachedStatus && Date.now() - lastCheck < 15000) {
            return res.json(cachedStatus);
        }

        const token = await getAccessToken();

        const response = await fetch(
            "https://api.kick.com/public/v1/channels?slug=absi",
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (!response.ok) {
            throw new Error("Kick API request failed");
        }

        const result = await response.json();
        const channel = result.data?.[0];

        if (!channel) {
            return res.status(404).json({
                error: "Channel not found"
            });
        }

        cachedStatus = {
            channel: "absi",
            isLive: channel.stream?.is_live === true,
            title: channel.stream_title || "",
            viewers: channel.stream?.viewer_count || 0,
            url: "https://kick.com/absi"
        };

        lastCheck = Date.now();

        res.json(cachedStatus);

    } catch (error) {
        console.error(error.message);

        res.status(502).json({
            error: "Unable to check Kick live status"
        });
    }
});

app.get("/", (req, res) => {
    res.send("ABSI LIVE SERVER IS RUNNING");
});

app.listen(PORT, () => {
    console.log(
        `ABSI Server running on http://localhost:${PORT}`
    );
});