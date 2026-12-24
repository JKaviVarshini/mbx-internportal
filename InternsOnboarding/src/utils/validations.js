export const validators = {
  /* =======================================
     Student ID
  ======================================= */

  studentId: (value) => {
    if (!value?.trim()) {
      return "Student ID is required";
    }

    return "";
  },

  /* =======================================
     Date of Birth
  ======================================= */

  dob: (value) => {
    if (!(value instanceof Date) || isNaN(value.getTime())) {
      return "Date of Birth is required";
    }

    return "";
  },

  /* =======================================
     First Name
  ======================================= */

  firstName: (value) => {
    if (!value?.trim()) {
      return "First Name is required";
    }

    if (!/^[A-Za-z ]+$/.test(value)) {
      return "Only alphabets allowed";
    }

    return "";
  },

  /* =======================================
     Middle Name
  ======================================= */

  middleName: (value) => {
    if (value && !/^[A-Za-z ]+$/.test(value)) {
      return "Only alphabets allowed";
    }

    return "";
  },

  /* =======================================
     Last Name
  ======================================= */

  lastName: (value) => {
    if (!value?.trim()) {
      return "Last Name is required";
    }

    if (!/^[A-Za-z ]+$/.test(value)) {
      return "Only alphabets allowed";
    }

    return "";
  },

  /* =======================================
     Phone
  ======================================= */

  phone: (value) => {
    const digits = value?.replace(/\D/g, "") || "";

    const localNumber =
      digits.length > 10
        ? digits.slice(-10)
        : digits;

    if (localNumber.length !== 10) {
      return "Mobile Number must be 10 digits";
    }

    return "";
  },

  /* =======================================
     LinkedIn
  ======================================= */

  linkedin: (value) => {
    if (
      value &&
      !/^https?:\/\/(www\.)?linkedin\.com\/.*$/i.test(
        value.trim()
      )
    ) {
      return "Enter a valid LinkedIn URL";
    }

    return "";
  },

  /* =======================================
     Domains of Interest
     
     Database:
       domains TEXT[]

     Example:
       [
         "Data Engineering",
         "DataOps"
       ]
  ======================================= */

  domains: (value) => {
    if (!Array.isArray(value) || value.length === 0) {
      return "Please select at least one domain";
    }

    const invalidDomains = value.filter(
      (domain) => typeof domain !== "string" || !domain.trim()
    );

    if (invalidDomains.length > 0) {
      return "Please enter a valid domain";
    }

    return "";
  },

  /* =======================================
     Email
  ======================================= */

  email: (value) => {
    if (!value?.trim()) {
      return "Email is required";
    }

    if (
      !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(
        value.trim()
      )
    ) {
      return "Enter a valid email address";
    }

    return "";
  },

  /* =======================================
     College
  ======================================= */

  college: (value) => {
    if (!value?.trim()) {
      return "College / University is required";
    }

    return "";
  },

  /* =======================================
     Degree
  ======================================= */

  degree: (value) => {
    if (!value) {
      return "Degree is required";
    }

    return "";
  },

  /* =======================================
     Graduation Year
  ======================================= */

  graduationYear: (value) => {
    if (!value) {
      return "Graduation Year is required";
    }

    return "";
  },

  /* =======================================
     Resume
  ======================================= */

  resume: (file) => {
    if (!file) {
      return "Resume is required";
    }

    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      return "Upload a PDF or Word document";
    }

    const maxSize = 5 * 1024 * 1024;

    if (file.size > maxSize) {
      return "Resume must be smaller than 10 MB";
    }

    return "";
  },
};