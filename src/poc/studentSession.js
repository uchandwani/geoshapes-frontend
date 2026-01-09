const KEY = "poc_student_code";

export function getSelectedStudentCode() {
  return localStorage.getItem(KEY) || "";
}

export function setSelectedStudentCode(code) {
  if (!code) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, code);
}
