package com.sonicai.control.ai

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL

/**
 * Minimal Gemini REST client. The key comes from the Keystore-encrypted store and is
 * never logged. Free-tier quota errors are surfaced, never retried against a paid tier.
 */
object GeminiClient {

    private const val BASE = "https://generativelanguage.googleapis.com/v1beta"

    suspend fun generate(
        apiKey: String,
        model: String,
        prompt: String,
        system: String? = null
    ): Result<String> = withContext(Dispatchers.IO) {
        if (apiKey.isBlank()) {
            return@withContext Result.failure(IllegalStateException("Add your Gemini API key in Settings first."))
        }
        runCatching {
            val body = JSONObject().apply {
                put("contents", JSONArray().put(JSONObject().apply {
                    put("role", "user")
                    put("parts", JSONArray().put(JSONObject().put("text", prompt)))
                }))
                put("generationConfig", JSONObject().apply {
                    put("temperature", 0.7)
                    put("maxOutputTokens", 1536)
                })
                if (!system.isNullOrBlank()) {
                    put("systemInstruction", JSONObject().put("parts", JSONArray().put(JSONObject().put("text", system))))
                }
            }

            val connection = (URL("$BASE/models/$model:generateContent?key=$apiKey").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                setRequestProperty("Content-Type", "application/json")
                doOutput = true
                connectTimeout = 20000
                readTimeout = 45000
            }

            connection.outputStream.use { it.write(body.toString().toByteArray()) }
            val code = connection.responseCode
            val stream = if (code in 200..299) connection.inputStream else connection.errorStream
            val text = BufferedReader(InputStreamReader(stream)).use { it.readText() }

            if (code !in 200..299) {
                val message = runCatching {
                    JSONObject(text).getJSONObject("error").getString("message")
                }.getOrDefault("HTTP $code")
                throw IllegalStateException(
                    when (code) {
                        400, 401, 403 -> "The API key was rejected: $message"
                        429 -> "The Gemini free-tier quota is exhausted. SONIC stops here instead of using a paid tier."
                        404 -> "That model is not available for this key."
                        else -> message
                    }
                )
            }

            val json = JSONObject(text)
            val parts = json.getJSONArray("candidates")
                .getJSONObject(0)
                .getJSONObject("content")
                .getJSONArray("parts")
            buildString {
                for (i in 0 until parts.length()) append(parts.getJSONObject(i).optString("text"))
            }.trim().ifEmpty { throw IllegalStateException("The provider returned an empty response.") }
        }
    }
}
