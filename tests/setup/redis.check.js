const redis = require("redis")

async function checkRedis() {
  const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379"
  console.log(`Testing Redis connection: ${REDIS_URL}`)
  
  const client = redis.createClient({ url: REDIS_URL })
  
  client.on("error", (err) => {
    console.error("❌ Redis connection error:", err.message)
    process.exit(1)
  })

  try {
    await client.connect()
    await client.set("leadforge_test", "ok")
    const val = await client.get("leadforge_test")
    await client.del("leadforge_test")
    await client.disconnect()

    if (val === "ok") {
      console.log("✅ Redis connected and working")
      console.log(`   URL: ${REDIS_URL}`)
      process.exit(0)
    } else {
      console.error("❌ Redis read/write test failed")
      process.exit(1)
    }
  } catch (err) {
    console.error("❌ Redis error:", err.message)
    process.exit(1)
  }
}

checkRedis()
