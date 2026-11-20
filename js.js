async function fetchVideoKey() {
  const baseUrl = "https://api.penpencil.cc.cd/videokey";
  
  // Using URLSearchParams makes it easy to read and edit parameters later
  const params = new URLSearchParams({
    video_id: "6a5f8ed8080c1f732a5f77e3",
    batch_id: "698ad3519549b300a5e1cc6a",
    subject_id: "69b5698ee506a608ee297ed1",
    lecture_id: "6a60d9475983b4a9e0bca484",
    type: "lecture",
    topicName: "Motion in a Plane 16 : Questions on Collisions of Projectile || Concept of Collisions || Closest distance of Approach || Rain Man Problem || NO DPP ",
    topic_id: "69dc843271d06abbf3869769",
    conversation_id: "6a5f8ed9b21b42f824c36ef3"
  });

  const url = `${baseUrl}?${params.toString()}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "Origin": "https://pwlive.pages.dev",
        "Referer": "https://pwlive.pages.dev/"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP Error! Status: ${response.status}`);
    }

    const data = await response.json();
    console.log("Success:", data);
    return data;

  } catch (error) {
    console.error("Failed to fetch video key:", error.message);
  }
}

fetchVideoKey();
