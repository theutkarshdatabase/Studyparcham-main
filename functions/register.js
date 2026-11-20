// functions/register.js
export async function onRequestPost(context) {
  const { request, env } = context;
  const { username, password } = await request.json();

  try {
    // Insert the new user into the database
    await env.DB.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)')
      .bind(username, password, 'student')
      .run();

    // Log them in immediately after creating the account
    return new Response(JSON.stringify({
      success: true,
      token: "simulated-jwt-token",
      student: { name: username, role: "student" }
    }), { 
      status: 200, 
      headers: { 'Content-Type': 'application/json' } 
    });

  } catch (error) {
    // If the username already exists, SQLite will throw an error
    return new Response(JSON.stringify({ message: 'Username already taken. Try another one.' }), { 
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
