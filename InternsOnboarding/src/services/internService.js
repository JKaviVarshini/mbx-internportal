import { supabase } from "@/lib/supabase";

const MAX_RESUME_SIZE = 10 * 1024 * 1024;
const ALLOWED_RESUME_EXTENSIONS = new Set(["pdf", "doc", "docx"]);

/* =======================================
   Create / Update Intern
======================================= */

export const createIntern = async (formData) => {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("User not authenticated");
  }

  /* =======================================
     Check Existing Registration
  ======================================= */

  const {
    data: existingIntern,
    error: existingInternError,
  } = await supabase
    .schema("intern")
    .from("interns")
    .select("id, resume_path")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingInternError) {
    console.error(
      "Failed to check existing intern:",
      existingInternError
    );

    throw existingInternError;
  }

  const isNewRegistration = !existingIntern;

  /* =======================================
     Normalize Domain Interests
     
     Database column:
       domains TEXT[]

     Expected:
       ["Data Engineering", "DataOps"]

     Backward compatible:
       "Data Engineering"
  ======================================= */

  const domainInterests = Array.isArray(formData.domains)
    ? formData.domains.filter(Boolean)
    : Array.isArray(formData.domain)
      ? formData.domain.filter(Boolean)
      : formData.domain
        ? [formData.domain]
        : [];

  let resumePath = null;

  if (formData.resume) {
    const extension = formData.resume.name.split(".").pop()?.toLowerCase();
    if (!ALLOWED_RESUME_EXTENSIONS.has(extension)) {
      throw new Error("Only PDF, DOC and DOCX resumes are allowed.");
    }
    if (formData.resume.size > MAX_RESUME_SIZE) {
      throw new Error("Resume size must not exceed 10 MB.");
    }

    const safeFileName = formData.resume.name.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );
    resumePath = `${user.id}/${crypto.randomUUID()}-${safeFileName}`;

    const { error: uploadError } = await supabase.storage
      .from("intern-resumes")
      .upload(resumePath, formData.resume, {
        contentType: formData.resume.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      console.error("Failed to upload resume:", uploadError);
      throw uploadError;
    }
  }

  /* =======================================
     Save Intern
  ======================================= */

  const payload = {
    user_id: user.id,

    first_name: formData.firstName,
    middle_name: formData.middleName || null,
    last_name: formData.lastName,

    email: formData.email,
    phone: formData.phone || null,

    college: formData.college || null,
    degree: formData.degree || null,

    graduation_year: formData.graduationYear
      ? Number(formData.graduationYear)
      : null,

    student_id: formData.studentId || null,

    dob: formData.dob || null,

    /* PostgreSQL TEXT[] */
    domains: domainInterests,

    linkedin_url: formData.linkedin || null,

    resume_path: resumePath || existingIntern?.resume_path || null,

    status: "pending",
  };

  const { data, error } = await supabase
    .schema("intern")
    .from("interns")
    .upsert(payload, {
      onConflict: "user_id",
    })
    .select()
    .single();

  if (error) {
    console.error("Supabase Error:", error);
    throw error;
  }

  /* =======================================
     Send Email Notification
     
     ONLY for NEW registrations
  ======================================= */

  if (isNewRegistration) {
    try {
      const body = new FormData();

      body.append(
        "firstName",
        data.first_name || ""
      );

      body.append(
        "middleName",
        data.middle_name || ""
      );

      body.append(
        "lastName",
        data.last_name || ""
      );

      body.append(
        "email",
        data.email || ""
      );

      body.append(
        "phone",
        data.phone || ""
      );

      body.append(
        "college",
        data.college || ""
      );

      body.append(
        "degree",
        data.degree || ""
      );

      body.append(
        "graduationYear",
        data.graduation_year
          ? String(data.graduation_year)
          : ""
      );

      body.append(
        "studentId",
        data.student_id || ""
      );

      body.append(
        "dob",
        data.dob || ""
      );

      /* =======================================
         Send domains as JSON

         Example:
         ["Data Engineering","DataOps"]
      ======================================= */

      body.append(
        "domains",
        JSON.stringify(data.domains || [])
      );

      body.append(
        "linkedin",
        data.linkedin_url || ""
      );

      /* =======================================
         Resume Attachment
      ======================================= */

      if (formData.resume) {
        body.append(
          "resume",
          formData.resume
        );
      }

      const { error: emailError } =
        await supabase.functions.invoke(
          "notify-registration",
          {
            body,
          }
        );

      if (emailError) {
        console.error(
          "Notification email failed:",
          emailError
        );
      }
    } catch (err) {
      console.error(
        "Failed to invoke notification function:",
        err
      );
    }
  }

  return data;
};

/* =======================================
   Get Intern By Current User
======================================= */

export const getInternByUser = async () => {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("User not authenticated");
  }

  const { data, error } = await supabase
    .schema("intern")
    .from("interns")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error(
      "Supabase Error:",
      error
    );

    throw error;
  }

  return data;
};

export const getResumePublicUrl = (resumePath) => {
  if (!resumePath) {
    return null;
  }

  const { data } = supabase.storage
    .from("intern-resumes")
    .getPublicUrl(resumePath);

  return data?.publicUrl || null;
};