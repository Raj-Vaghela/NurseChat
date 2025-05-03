import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    // Parse request body
    const { content, metadata, notes } = await request.json();

    if (!content) {
      return NextResponse.json(
        { error: "Missing required content field" },
        { status: 400 }
      );
    }

    // Initialize Supabase client
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Server configuration error" },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse metadata
    let parsedMetadata;
    try {
      parsedMetadata = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
    } catch (e) {
      console.error("Error parsing metadata:", e);
      return NextResponse.json(
        { error: "Invalid metadata format" },
        { status: 400 }
      );
    }

    // Generate filename from metadata or use timestamp
    const filename = parsedMetadata?.hospital_name 
      ? `${parsedMetadata.hospital_name.replace(/\s+/g, '_').toLowerCase()}_info.md` 
      : `hospital_info_${Date.now()}.md`;

    // Insert the new file
    const { data, error } = await supabase
      .from("hospital_info_files")
      .insert([
        {
          file_name: filename,
          file_content: content,
          version: parseInt(parsedMetadata?.version) || 1,
          is_active: false, // Default to inactive
          scheduled_activation_time: null,
          notes: notes || null,
        },
      ])
      .select();

    if (error) {
      console.error("Error inserting hospital info:", error);
      return NextResponse.json(
        { error: "Failed to save hospital information" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Hospital information saved successfully",
      data,
    });
  } catch (error) {
    console.error("Error in save-structured API route:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
} 