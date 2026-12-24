/// <reference path="../deno-globals.d.ts" />

import { serve } from "https://deno.land/std/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL =
    Deno.env.get("SUPABASE_URL")!;

const SUPABASE_ANON_KEY =
    Deno.env.get("SUPABASE_ANON_KEY")!;

const SERVICE_ROLE_KEY =
    Deno.env.get("SERVICE_ROLE_KEY")!;

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods":
        "POST, OPTIONS",
};

const VALID_STATUS = [
    "pending",
    "selected",
    "onboarded",
    "rejected",
];

serve(async (req) => {

    if (req.method === "OPTIONS") {
        return new Response("ok", {
            headers: corsHeaders,
        });
    }

    try {

        console.log(
            "======================================"
        );

        console.log(
            "ADMIN API REQUEST"
        );

        console.log(
            "======================================"
        );

        /* ======================================
           1. AUTHORIZATION HEADER
        ====================================== */

        const authHeader =
            req.headers.get("Authorization");

        if (!authHeader) {
            return Response.json(
                {
                    success: false,
                    message:
                        "Missing authorization header",
                },
                {
                    status: 401,
                    headers: corsHeaders,
                }
            );
        }

        if (!authHeader.startsWith("Bearer ")) {
            return Response.json(
                {
                    success: false,
                    message:
                        "Invalid authorization header",
                },
                {
                    status: 401,
                    headers: corsHeaders,
                }
            );
        }

        const token =
            authHeader
                .replace("Bearer ", "")
                .trim();

        if (!token) {
            return Response.json(
                {
                    success: false,
                    message:
                        "Missing access token",
                },
                {
                    status: 401,
                    headers: corsHeaders,
                }
            );
        }

        console.log(
            "Authorization header received"
        );

        /* ======================================
           2. AUTH CLIENT
        ====================================== */

        const supabaseAuth =
            createClient(
                SUPABASE_URL,
                SUPABASE_ANON_KEY,
                {
                    global: {
                        headers: {
                            Authorization:
                                `Bearer ${token}`,
                        },
                    },
                }
            );

        /* ======================================
           3. VERIFY USER
        ====================================== */

        const {
            data: { user },
            error: userError,
        } =
            await supabaseAuth.auth.getUser(
                token
            );

        if (userError) {

            console.error(
                "AUTH USER ERROR:",
                userError
            );

            return Response.json(
                {
                    success: false,
                    message:
                        "Invalid or expired session",
                },
                {
                    status: 401,
                    headers: corsHeaders,
                }
            );
        }

        if (!user) {
            return Response.json(
                {
                    success: false,
                    message:
                        "User is not authenticated",
                },
                {
                    status: 401,
                    headers: corsHeaders,
                }
            );
        }

        console.log(
            "Authenticated user:",
            user.id
        );

        console.log(
            "Authenticated email:",
            user.email
        );

        /* ======================================
           4. SERVICE ROLE CLIENT
        ====================================== */

        const supabaseAdmin =
            createClient(
                SUPABASE_URL,
                SERVICE_ROLE_KEY
            );

        /* ======================================
           5. ADMIN CHECK
        ====================================== */

        /*
         * IMPORTANT:
         *
         * Your current admin_users table is:
         *
         * id uuid primary key
         * name text
         * role text
         * email text
         *
         * Therefore we check:
         *
         * admin_users.id = auth.users.id
         */

        const {
            data: admin,
            error: adminError,
        } =
            await supabaseAdmin
                .schema("intern")
                .from("admin_users")
                .select(
                    "id, email, name, role"
                )
                .eq("id", user.id)
                .maybeSingle();

        if (adminError) {

            console.error(
                "ADMIN LOOKUP ERROR:",
                adminError
            );

            return Response.json(
                {
                    success: false,
                    message:
                        adminError.message,
                    code:
                        adminError.code,
                    details:
                        adminError.details,
                    hint:
                        adminError.hint,
                },
                {
                    status: 500,
                    headers: corsHeaders,
                }
            );
        }

        if (!admin) {

            console.error(
                "User is not registered as admin:",
                user.id
            );

            return Response.json(
                {
                    success: false,
                    message:
                        "User is not authorized as an admin",
                },
                {
                    status: 403,
                    headers: corsHeaders,
                }
            );
        }

        if (
            admin.role !== "admin"
        ) {

            return Response.json(
                {
                    success: false,
                    message:
                        "User is not authorized as an admin",
                },
                {
                    status: 403,
                    headers: corsHeaders,
                }
            );
        }

        console.log(
            "Admin authenticated:",
            admin.email
        );

        /* ======================================
           6. REQUEST BODY
        ====================================== */

        const body =
            await req.json();

        console.log(
            "Action:",
            body?.action
        );

        const {
            action,
            userId,
            values,
            status,
            comment,
        } = body;

        /* ======================================
           ACTIONS
        ====================================== */

        switch (action) {

            /* ==================================
               CURRENT ADMIN
            ================================== */

            case "getCurrentAdmin": {

                return Response.json(
                    {
                        success: true,
                        admin,
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               LIST INTERNS
            ================================== */

            case "listInterns": {

                const {
                    data,
                    error,
                } =
                    await supabaseAdmin
                        .schema("intern")
                        .from("interns")
                        .select("*")
                        .order(
                            "created_at",
                            {
                                ascending: false,
                            }
                        );

                if (error) {
                    throw error;
                }

                return Response.json(
                    {
                        success: true,
                        interns: data || [],
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               DOWNLOAD RESUME
            ================================== */

            case "downloadResume": {

                if (!userId) {
                    return Response.json(
                        {
                            success: false,
                            message: "Intern ID is required",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                const {
                    data: intern,
                    error: internError,
                } = await supabaseAdmin
                    .schema("intern")
                    .from("interns")
                    .select("resume_path")
                    .eq("id", userId)
                    .maybeSingle();

                if (internError) {
                    throw internError;
                }

                if (!intern) {
                    return Response.json(
                        {
                            success: false,
                            message: "Intern not found",
                        },
                        {
                            status: 404,
                            headers: corsHeaders,
                        }
                    );
                }

                if (!intern.resume_path) {
                    return Response.json(
                        {
                            success: false,
                            message: "This intern has not uploaded a resume",
                        },
                        {
                            status: 404,
                            headers: corsHeaders,
                        }
                    );
                }

                const { data: signedUrl, error: signedUrlError } =
                    await supabaseAdmin.storage
                        .from("intern-resumes")
                        .createSignedUrl(intern.resume_path, 60);

                if (signedUrlError) {
                    throw signedUrlError;
                }

                if (!signedUrl?.signedUrl) {
                    throw new Error("Could not create a signed resume URL");
                }

                return Response.json(
                    {
                        success: true,
                        downloadUrl: signedUrl.signedUrl,
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               GET INTERN
            ================================== */

            case "getIntern": {

                if (!userId) {
                    return Response.json(
                        {
                            success: false,
                            message:
                                "Intern ID is required",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                const {
                    data,
                    error,
                } =
                    await supabaseAdmin
                        .schema("intern")
                        .from("interns")
                        .select("*")
                        .eq("id", userId)
                        .maybeSingle();

                if (error) {
                    throw error;
                }

                if (!data) {
                    return Response.json(
                        {
                            success: false,
                            message:
                                "Intern not found",
                        },
                        {
                            status: 404,
                            headers: corsHeaders,
                        }
                    );
                }

                return Response.json(
                    {
                        success: true,
                        intern: data,
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               UPDATE INTERN
            ================================== */

            case "updateIntern": {

                if (!userId) {
                    return Response.json(
                        {
                            success: false,
                            message:
                                "Intern ID is required",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                if (!values) {
                    return Response.json(
                        {
                            success: false,
                            message:
                                "Update values are required",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                /* -------------------------------
                   STATUS
                -------------------------------- */

                let finalStatus =
                    values.status;

                if (
                    typeof finalStatus ===
                    "string"
                ) {
                    finalStatus =
                        finalStatus
                            .toLowerCase()
                            .trim();
                }

                if (
                    !VALID_STATUS.includes(
                        finalStatus
                    )
                ) {
                    finalStatus =
                        "pending";
                }

                /* -------------------------------
                   DOMAINS
                   
                   PostgreSQL TEXT[]
                -------------------------------- */

                let finalDomains = [];

                if (
                    Array.isArray(
                        values.domains
                    )
                ) {

                    finalDomains =
                        values.domains
                            .filter(Boolean);

                } else if (
                    values.domains
                ) {

                    finalDomains = [
                        values.domains,
                    ];

                }

                /* -------------------------------
                   UPDATE OBJECT
                -------------------------------- */

                const updateObject = {

                    first_name:
                        values.first_name ||
                        null,

                    middle_name:
                        values.middle_name ||
                        null,

                    last_name:
                        values.last_name ||
                        null,

                    email:
                        values.email ||
                        null,

                    phone:
                        values.phone ||
                        null,

                    college:
                        values.college ||
                        null,

                    degree:
                        values.degree ||
                        null,

                    graduation_year:
                        values.graduation_year
                            ? Number(
                                values.graduation_year
                            )
                            : null,

                    student_id:
                        values.student_id ||
                        null,

                    dob:
                        values.dob ||
                        null,

                    /*
                     * IMPORTANT
                     *
                     * Do NOT use:
                     *
                     * domain
                     *
                     * Use:
                     *
                     * domains
                     */
                    domains:
                        finalDomains,

                    linkedin_url:
                        values.linkedin_url ||
                        null,

                    status:
                        finalStatus,

                    comment: values.comment || null,

                    updated_at:
                        new Date().toISOString(),
                };

                console.log(
                    "UPDATE OBJECT:"
                );

                console.log(
                    updateObject
                );

                const {
                    data,
                    error,
                } =
                    await supabaseAdmin
                        .schema("intern")
                        .from("interns")
                        .update(updateObject)
                        .eq("id", userId)
                        .select()
                        .maybeSingle();

                if (error) {
                    throw error;
                }

                if (!data) {

                    return Response.json(
                        {
                            success: false,
                            message:
                                "Intern not found",
                        },
                        {
                            status: 404,
                            headers: corsHeaders,
                        }
                    );
                }

                return Response.json(
                    {
                        success: true,
                        intern: data,
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               UPDATE STATUS
            ================================== */

            case "updateStatus": {

                if (!userId) {
                    return Response.json(
                        {
                            success: false,
                            message:
                                "Intern ID is required",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                let finalStatus =
                    status;

                if (
                    typeof finalStatus ===
                    "string"
                ) {

                    finalStatus =
                        finalStatus
                            .toLowerCase()
                            .trim();
                }

                if (
                    !VALID_STATUS.includes(
                        finalStatus
                    )
                ) {

                    return Response.json(
                        {
                            success: false,
                            message:
                                "Invalid status",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                const {
                    data,
                    error,
                } =
                    await supabaseAdmin
                        .schema("intern")
                        .from("interns")
                        .update({
                            status:
                                finalStatus,

                            updated_at:
                                new Date()
                                    .toISOString(),
                        })
                        .eq("id", userId)
                        .select()
                        .maybeSingle();

                if (error) {
                    throw error;
                }

                if (!data) {

                    return Response.json(
                        {
                            success: false,
                            message:
                                "Intern not found",
                        },
                        {
                            status: 404,
                            headers: corsHeaders,
                        }
                    );
                }

                return Response.json(
                    {
                        success: true,
                        intern: data,
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               UPDATE COMMENT
            ================================== */

            case "updateComment": {
                if (!userId) {
                    return Response.json(
                        {
                            success: false,
                            message: "Intern ID is required",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                const {
                    data,
                    error,
                } = await supabaseAdmin
                    .schema("intern")
                    .from("interns")
                    .update({
                        comment:
                            typeof comment === "string" && comment.trim()
                                ? comment.trim()
                                : null,
                        updated_at: new Date().toISOString(),
                    })
                    .eq("id", userId)
                    .select()
                    .maybeSingle();

                if (error) {
                    throw error;
                }

                if (!data) {
                    return Response.json(
                        {
                            success: false,
                            message: "Intern not found",
                        },
                        {
                            status: 404,
                            headers: corsHeaders,
                        }
                    );
                }

                return Response.json(
                    {
                        success: true,
                        intern: data,
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               DELETE INTERN
            ================================== */

            case "deleteIntern": {

                if (!userId) {
                    return Response.json(
                        {
                            success: false,
                            message:
                                "Intern ID is required",
                        },
                        {
                            status: 400,
                            headers: corsHeaders,
                        }
                    );
                }

                const {
                    error,
                } =
                    await supabaseAdmin
                        .schema("intern")
                        .from("interns")
                        .delete()
                        .eq("id", userId);

                if (error) {
                    throw error;
                }

                return Response.json(
                    {
                        success: true,
                    },
                    {
                        status: 200,
                        headers: corsHeaders,
                    }
                );
            }

            /* ==================================
               UNKNOWN ACTION
            ================================== */

            default: {

                return Response.json(
                    {
                        success: false,
                        message:
                            `Unknown action: ${action}`,
                    },
                    {
                        status: 400,
                        headers: corsHeaders,
                    }
                );
            }
        }

    } catch (err: any) {

        console.error(
            "======================================"
        );

        console.error(
            "ADMIN API ERROR"
        );

        console.error(err);

        console.error(
            "======================================"
        );

        return Response.json(
            {
                success: false,
                message:
                    err?.message ??
                    "Unknown server error",

                code:
                    err?.code ?? null,

                details:
                    err?.details ?? null,

                hint:
                    err?.hint ?? null,
            },
            {
                status: 500,
                headers: corsHeaders,
            }
        );
    }
});