/// <reference path="../deno-globals.d.ts" />

import { Resend } from "resend";
import { createClient } from "jsr:@supabase/supabase-js@2";


const resendApiKey = Deno.env.get("RESEND_API_KEY");
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SERVICE_ROLE_KEY");


if (!resendApiKey)
{
  throw new Error("RESEND_API_KEY is missing");
}

if (!supabaseUrl)
{
  throw new Error("SUPABASE_URL is missing");
}

if (!serviceRoleKey)
{
  throw new Error("SERVICE_ROLE_KEY is missing");
}


const resend = new Resend(resendApiKey);


const supabase = createClient(
  supabaseUrl,
  serviceRoleKey
);


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};


function arrayBufferToBase64(buffer: ArrayBuffer)
{

  const bytes = new Uint8Array(buffer);

  const chunkSize = 0x8000;

  let binary = "";

  for (let i = 0; i < bytes.length; i += chunkSize)
  {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + chunkSize)
    );
  }

  return btoa(binary);
}

Deno.serve(async (req) =>
{


  if (req.method === "OPTIONS")
  {

    return new Response("ok", {
      headers: corsHeaders,
    });

  }


  try
  {

    console.log("========== notify-registration ==========");


    console.log("Step 1: Parsing FormData");


    const form = await req.formData();


    console.log("Step 2: Reading fields");


    const firstName = String(form.get("firstName") || "");
    const middleName = String(form.get("middleName") || "");
    const lastName = String(form.get("lastName") || "");

    const email = String(form.get("email") || "");
    const phone = String(form.get("phone") || "");

    const college = String(form.get("college") || "");
    const domainsRaw = form.get("domains");

    let domains = [];

    if (domainsRaw)
    {
      try
      {
        const parsed = JSON.parse(String(domainsRaw));

        domains = Array.isArray(parsed)
          ? parsed.filter(Boolean)
          : [String(parsed)];
      } catch
      {
        // Backward compatibility if a plain string is received
        domains = [String(domainsRaw)].filter(Boolean);
      }
    }
    const resume = form.get("resume") as File | null;


    console.log({
      firstName,
      email,
      college,
      domainsRaw,
      hasResume: !!resume,
    });



    const fullName = [
      firstName,
      middleName,
      lastName
    ]
      .filter(Boolean)
      .join(" ");



    console.log("Step 3: Fetching recipients");


    const {
      data: recipientData,
      error: recipientError
    } =
      await supabase
        .schema("intern")
        .from("notification_recipients")
        .select("email")
        .eq("is_active", true);



    if (recipientError)
    {

      console.error(
        "Recipient query failed:",
        recipientError
      );

      throw recipientError;

    }



    const recipients = (recipientData ?? [])
      .map((r) => r.email)
      .filter(Boolean);



    console.log(
      "Recipients:",
      recipients
    );



    if (!recipients.length)
    {

      throw new Error(
        "No active notification recipients found"
      );

    }



    const attachments = [];



    if (resume)
    {


      console.log(
        "Processing resume:",
        resume.name,
        resume.size
      );


      const buffer =
        await resume.arrayBuffer();


      console.log(
        "Resume buffer created"
      );


      attachments.push({

        filename: resume.name,

        content:
          arrayBufferToBase64(buffer)

      });


      console.log(
        "Attachment prepared"
      );

    }



    const submittedAt =
      new Date().toLocaleString(
        "en-IN",
        {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Kolkata"
        }
      );



    console.log(
      "Step 4: Calling Resend"
    );


    const response =
      await resend.emails.send({

        from:
          "Intern Portal <onboarding@resend.dev>",


        to: recipients,


        subject:
          `New Intern Registration - ${fullName}`,



        attachments,



        html: `


<!DOCTYPE html>

<html>

<head>

<meta name="viewport" content="width=device-width, initial-scale=1.0">

</head>


<body style="
margin:0;
padding:0;
background:#f5f7fb;
font-family:Arial,Helvetica,sans-serif;
">


<table width="100%" cellpadding="0" cellspacing="0">

<tr>

<td align="center" style="padding:30px 15px;">


<table width="640"
cellpadding="0"
cellspacing="0"
style="
background:#ffffff;
border-radius:14px;
overflow:hidden;
border:1px solid #e5e7eb;
">


<!-- HEADER -->

<tr>

<td style="
background:#1E40AF;
padding:35px;
text-align:center;
">



<div style="
display:inline-block;
background:#DCFCE7;
color:#166534;
padding:6px 14px;
border-radius:30px;
font-size:12px;
font-weight:bold;
letter-spacing:.5px;
">
NEW APPLICATION
</div>



<h1 style="
color:#ffffff;
font-size:28px;
margin:18px 0 10px;
">
New Internship Registration
</h1>



<p style="
color:#dbeafe;
font-size:15px;
margin:0;
">
A new candidate has submitted an internship application.
</p>


</td>

</tr>
<!-- BODY -->

<tr>

<td style="
padding:35px;
">


<h2 style="
font-size:20px;
color:#111827;
margin:0 0 20px;
">
Applicant Information
</h2>



<table width="100%"
cellpadding="0"
cellspacing="0"
style="
border-collapse:collapse;
">


<tr>

<td style="
padding:12px 0;
color:#6b7280;
font-size:14px;
border-bottom:1px solid #e5e7eb;
width:40%;
">
Applicant Name
</td>


<td style="
padding:12px 0;
color:#111827;
font-weight:600;
border-bottom:1px solid #e5e7eb;
">
${fullName}
</td>


</tr>



<tr>

<td style="
padding:12px 0;
color:#6b7280;
font-size:14px;
border-bottom:1px solid #e5e7eb;
">
Email Address
</td>


<td style="
padding:12px 0;
color:#111827;
border-bottom:1px solid #e5e7eb;
word-break:break-word;
">
${email}
</td>


</tr>



<tr>

<td style="
padding:12px 0;
color:#6b7280;
font-size:14px;
border-bottom:1px solid #e5e7eb;
">
Contact Number
</td>


<td style="
padding:12px 0;
color:#111827;
border-bottom:1px solid #e5e7eb;
">
${phone || "-"}
</td>


</tr>



<tr>

<td style="
padding:12px 0;
color:#6b7280;
font-size:14px;
border-bottom:1px solid #e5e7eb;
">
College / University
</td>


<td style="
padding:12px 0;
color:#111827;
border-bottom:1px solid #e5e7eb;
">
${college || "-"}
</td>


</tr>



<tr>

<td style="
padding:12px 0;
color:#6b7280;
font-size:14px;
border-bottom:1px solid #e5e7eb;
">
Preferred Domain
</td>


<td style="
padding:12px 0;
color:#111827;
border-bottom:1px solid #e5e7eb;
">
${domain || "-"}
</td>


</tr>



<tr>

<td style="
padding:12px 0;
color:#6b7280;
font-size:14px;
">
Submitted At
</td>


<td style="
padding:12px 0;
color:#111827;
">
${submittedAt}
</td>


</tr>



</table>

<br>


${resume
            ?
            `

<table width="100%"
cellpadding="0"
cellspacing="0">

<tr>

<td style="
background:#f0fdf4;
border-left:5px solid #16a34a;
padding:18px;
border-radius:8px;
">


<div style="
font-size:16px;
font-weight:bold;
color:#166534;
margin-bottom:8px;
">
📄 Resume Attached
</div>


<div style="
font-size:14px;
color:#374151;
word-break:break-word;
">
${resume.name}
</div>


</td>

</tr>

</table>

`
            :
            ""
          }



</td>

</tr>
<!-- FOOTER -->

<tr>

<td style="
background:#f9fafb;
border-top:1px solid #e5e7eb;
padding:25px;
text-align:center;
">


<div style="
font-size:13px;
color:#6b7280;
line-height:20px;
">

This notification was generated automatically by

<br>


<strong style="
color:#111827;
">

Innova Solutions

</strong>


<br>


Intern Onboarding Portal


</div>


</td>

</tr>


</table>


</td>

</tr>

</table>


</body>

</html>


        `,

      });


    console.log(
      "Resend response:",
      JSON.stringify(response)
    );


    const {
      data,
      error
    } = response;



    if (error)
    {

      console.error(
        "Resend error:",
        error
      );

      throw error;

    }



    console.log(
      "Email sent successfully"
    );



    return new Response(

      JSON.stringify({

        success: true,

        recipients:
          recipients.length,

        data

      }),

      {

        status: 200,

        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }

      }

    );



  }


  catch (err)
  {


    console.error(
      "========== UNHANDLED ERROR =========="
    );


    if (err instanceof Error)
    {

      console.error(
        "Message:",
        err.message
      );


      console.error(
        "Stack:",
        err.stack
      );

    }
    else
    {

      console.error(err);

    }



    return new Response(

      JSON.stringify({

        success: false,

        message:
          err instanceof Error
            ? err.message
            : "Unknown error"

      }),

      {

        status: 500,

        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }

      }

    );


  }


});