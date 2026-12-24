// import { supabase } from "@/lib/supabase";

// export async function getAllInterns() {
//   const {
//     data: sessionData,
//     error: sessionError,
//   } = await supabase.auth.getSession();

//   if (sessionError) {
//     throw sessionError;
//   }

//   const session = sessionData?.session;

//   if (!session) {
//     throw new Error("Admin is not logged in.");
//   }

//   console.log(
//     "LIST INTERNS AUTH USER:",
//     session.user?.id
//   );

//   const {
//     data,
//     error,
//   } = await supabase.functions.invoke(
//     "list-interns",
//     {
//       headers: {
//         Authorization:
//           `Bearer ${session.access_token}`,
//       },

//       body: {},
//     }
//   );

//   if (error) {
//     console.error(
//       "list-interns Edge Function error:",
//       error
//     );

//     if (error.context) {
//       try {
//         const errorBody =
//           await error.context.json();

//         console.error(
//           "list-interns response:",
//           errorBody
//         );
//       } catch {
//         // Ignore response parsing errors
//       }
//     }

//     throw error;
//   }

//   if (!data?.success) {
//     throw new Error(
//       data?.message ||
//         "Failed to fetch interns."
//     );
//   }

//   return data.data;
// }