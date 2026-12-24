import { supabase } from "@/lib/supabase";

/* =======================================
   Generic Admin API
======================================= */

async function adminRequest(
    action,
    payload = {}
) {
    

    /*
     * Check Supabase Auth session
     */

    const {
        data: sessionData,
        error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
        console.error(
            "Session error:",
            sessionError
        );

        throw sessionError;
    }

    const session =
        sessionData?.session;

    if (!session) {
        throw new Error(
            "Admin is not logged in."
        );
    }

    

    /*
     * Invoke Edge Function
     *
     * Supabase automatically uses the
     * authenticated session.
     */

    const {
        data,
        error,
    } = await supabase.functions.invoke(
        "admin-api",
        {
            body: {
                action,
                ...payload,
            },
        }
    );

   

    

    if (error) {
        console.error(
            "EDGE FUNCTION ERROR"
        );

        console.error(error);

        /*
         * Try to inspect the actual Edge Function
         * response body.
         */

        if (error.context) {
            try {
                const response =
                    error.context;

                const text =
                    await response.text();

                let responseBody;
                try {
                    responseBody = JSON.parse(text);
                } catch {
                    // Keep the original non-JSON response for logging below.
                }

                if (responseBody?.message) {
                    throw new Error(responseBody.message);
                }

                console.error(
                    "EDGE FUNCTION BODY:",
                    text
                );
            } catch (contextError) {
                console.error(
                    "Could not read Edge Function response:",
                    contextError
                );
            }
        }

        throw error;
    }

    if (!data?.success) {
        throw new Error(
            data?.message ||
            "Admin request failed."
        );
    }

    return data;
}

/* =======================================
   Dashboard
======================================= */

export async function getInterns() {
    const data =
        await adminRequest(
            "listInterns"
        );

    return data.interns;
}

export async function getResumeDownloadUrl(userId) {
    if (!userId) {
        throw new Error("Intern ID is required.");
    }

    const data = await adminRequest("downloadResume", { userId });

    if (!data.downloadUrl) {
        throw new Error("Supabase did not return a resume URL.");
    }

    return data.downloadUrl;
}

/* =======================================
   Get Single Intern
======================================= */

export async function getIntern(
    userId
) {
    if (!userId) {
        throw new Error(
            "Intern ID is required."
        );
    }

    const data =
        await adminRequest(
            "getIntern",
            {
                userId,
            }
        );

    return data.intern;
}

/* =======================================
   Update Intern
======================================= */

export async function updateIntern(
    userId,
    formData
) {
    if (!userId) {
        throw new Error(
            "Intern ID is required."
        );
    }

    const allowedStatus = [
        "pending",
        "selected",
        "onboarded",
        "rejected",
    ];

    const status =
        allowedStatus.includes(
            formData.status
        )
            ? formData.status
            : "pending";

    /*
     * IMPORTANT:
     *
     * Database now uses:
     *
     *     domains TEXT[]
     *
     * instead of:
     *
     *     domain TEXT
     */

    const domains = Array.isArray(
        formData.domains
    )
        ? formData.domains
              .filter(
                  (domain) =>
                      typeof domain === "string" &&
                      domain.trim() !== ""
              )
              .map((domain) =>
                  domain.trim()
              )
        : [];

    const values = {
        first_name:
            formData.firstName,

        middle_name:
            formData.middleName ||
            null,

        last_name:
            formData.lastName,

        email:
            formData.email,

        phone:
            formData.phone ||
            null,

        college:
            formData.college ||
            null,

        degree:
            formData.degree ||
            null,

        graduation_year:
            formData.graduationYear
                ? Number(
                      formData.graduationYear
                  )
                : null,

        student_id:
            formData.studentId ||
            null,

        dob:
            formData.dob
                ? new Date(
                      formData.dob
                  )
                      .toISOString()
                      .split("T")[0]
                : null,

        /*
         * NEW
         */
        domains,

        linkedin_url:
            formData.linkedin ||
            null,

        status,

        comment:
            formData.comment ||
            null,
    };

    const data =
        await adminRequest(
            "updateIntern",
            {
                userId,
                values,
            }
        );

    return data.intern;
}

export async function updateInternComment(
    userId,
    comment
) {
    if (!userId) {
        throw new Error(
            "Intern ID is required."
        );
    }

    const data = await adminRequest(
        "updateComment",
        {
            userId,
            comment: comment?.trim() || null,
        }
    );

    return data.intern;
}

/* =======================================
   Update Status
======================================= */

export async function updateStatus(
    userId,
    status
) {
    if (!userId) {
        throw new Error(
            "Intern ID is required."
        );
    }

    const allowedStatus = [
        "pending",
        "selected",
        "onboarded",
        "rejected",
    ];

    if (
        !allowedStatus.includes(
            status
        )
    ) {
        throw new Error(
            `Invalid status: ${status}`
        );
    }

    const data =
        await adminRequest(
            "updateStatus",
            {
                userId,
                status,
            }
        );

    return data.intern;
}

/* =======================================
   Delete Intern
======================================= */

export async function deleteIntern(
    userId
) {
    if (!userId) {
        throw new Error(
            "Intern ID is required."
        );
    }

    return await adminRequest(
        "deleteIntern",
        {
            userId,
        }
    );
}

/* =======================================
   Alias
======================================= */

export async function updateInternStatus(
    id,
    status
) {
    return updateStatus(
        id,
        status
    );
}