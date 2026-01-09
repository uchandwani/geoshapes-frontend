const strings = {
  en: {
    app: { circles: "Circle Theorems", triangles: "Triangle Theorems", qa: "Q&A" },
    ui: { prev: "◀", next: "▶", instructions: "Instructions" },
    circles: {
      tabs: { subtended: "Subtended Angles", cyclic: "Cyclic Quadrilateral", altsegment: "Alternate Segment Theorem" },
      labels: {
        tangentAtA: "tangent at A",
        centralEquals: "∠AOB ≈ 2 × ∠ACB",
        sameChord: "∠ACB ≈ ∠ADB (same chord AB)",
        sumOpp180: "Opposite angles in a cyclic quadrilateral are supplementary"
      },
      instructions: {
        subtended: [
          "Drag A and B around the circle to change the arc AB.",
          "Move point C or D on the circumference to see the inscribed angles.",
          "Notice: ∠AOB (center) ≈ 2 × ∠ACB.",
          "Try small/big arcs and compare angles."
        ],
        cyclic: [
          "Drag A, B, C, D on the circle to form a cyclic quadrilateral.",
          "Check that opposite angles add to 180°.",
          "Nudge any vertex and watch the sums stay ≈ 180°."
        ],
        altsegment: [
          "Drag A, B, C on the circle.",
          "The angle between the tangent at A and chord AB equals ∠ACB.",
          "Try flipping C across the chord to see the alternate segment.",
        ]
      },
      questions: {
        subtended: [
          { id: "S1", prompt: "If ∠AOB = 60°, what is the subtended angle on the circle?", rubricKey: "30" },
          { id: "S2", prompt: "Arc AB subtends 40° at the center. Find ∠ACB.", rubricKey: "20" }
        ],
        cyclic: [
          { id: "C1", prompt: "In a cyclic quadrilateral, ∠A + ∠C equals?", rubricKey: "180" },
          { id: "C2", prompt: "If ∠A = 115°, what is ∠C?", rubricKey: "65" }
        ],
        altsegment: [
          { id: "A1", prompt: "Angle between tangent and chord equals angle in the ______ segment.", rubricKey: "alternate" },
          { id: "A2", prompt: "If the tangent-chord angle at A is 40°, what is ∠ACB?", rubricKey: "40" }
        ]
      }
    },
    triangles: {
      tabs: {
        sum: "Angle Sum", isosceles: "Isosceles", exterior: "Exterior Angle",
        mid: "Mid-Segment", proportionality: "Proportionality", bisector: "Angle Bisector"
      },
      labels: { bisector: "bisector", parallel: "DE ∥ BC" },
      instructions: {
        sum: [
          "Drag A, B, C to reshape the triangle.",
          "Watch ∠A, ∠B, ∠C update live.",
          "Observe the sum stays ≈ 180°."
        ],
        isosceles: [
          "Move A, B, C; check AB = AC.",
          "Base angles ∠B and ∠C stay equal.",
        ],
        exterior: [
          "Drag vertices; the red ray shows the exterior angle.",
          "Exterior angle at A ≈ ∠B + ∠C."
        ],
        mid: [
          "D and E are midpoints of AB and AC.",
          "DE is ∥ BC and |DE| ≈ ½·|BC|."
        ],
        proportionality: [
          "Drag the slider on AB to change t.",
          "With DE ∥ BC, AD/DB = AE/EC."
        ],
        bisector: [
          "AD is the angle bisector from A to BC.",
          "Check BD/DC = AB/AC."
        ],
      },
      questions: {
        sum: [
          { id: "T1", prompt: "In any triangle, ∠A + ∠B + ∠C equals?", rubricKey: "180" },
          { id: "T2", prompt: "If ∠A = 50° and ∠B = 65°, find ∠C.", rubricKey: "65" },
        ],
        isosceles: [
          { id: "I1", prompt: "In ΔABC with AB = AC, which base angles are equal?", rubricKey: "B and C" },
          { id: "I2", prompt: "If AB = AC and ∠B = 42°, then ∠C = ?", rubricKey: "42" },
        ],
        exterior: [
          { id: "E1", prompt: "The exterior angle at A equals the sum of which two interior angles?", rubricKey: "B and C" },
          { id: "E2", prompt: "If exterior ∠ at A is 118° and ∠B = 45°, find ∠C.", rubricKey: "73" },
        ],
        mid: [
          { id: "M1", prompt: "A segment joining midpoints of two sides is ∥ to the third side and its length is ____ the third side.", rubricKey: "half" },
          { id: "M2", prompt: "If BC = 14 cm, then DE (mid-segment) = ?", rubricKey: "7" },
        ],
        proportionality: [
          { id: "P1", prompt: "If DE ∥ BC, then AD/DB equals AE/EC. True or False?", rubricKey: "True" },
          { id: "P2", prompt: "With DE ∥ BC and AD:DB = 2:3, then AE:EC = ?", rubricKey: "2:3" },
        ],
        bisector: [
            {
              id: "B1",
              prompt: "Angle bisector from A meets BC at D. Then BD/DC equals ____ / ____.",
              rubricKey: "AB/AC",
              exerciseCode: "TRI_BISECTOR_Q1",
            },
            {
              id: "B2",
              prompt: "If AB = 6 and AC = 9, then BD:DC = ?",
              rubricKey: "2:3",
              exerciseCode: "TRI_BISECTOR_Q2",
            },

            // ✅ NEW (3 questions)
            {
              id: "B3",
              prompt: "In △ABC, AD bisects ∠A. If AB = 10 and AC = 15, what is BD:DC?",
              rubricKey: "2:3",
              exerciseCode: "TRI_BISECTOR_Q3",
            },
            {
              id: "B4",
              prompt: "In △ABC, AD is the angle bisector of ∠A. If BD = 6 and DC = 9, what is AB:AC?",
              rubricKey: "2:3",
              exerciseCode: "TRI_BISECTOR_Q4",
            },
            {
              id: "B5",
              prompt: "In △ABC, AD bisects ∠A. If AB:AC = 5:7 and BC = 36, find BD.",
              rubricKey: "15",
              exerciseCode: "TRI_BISECTOR_Q5",
            },
          ],

      }
    }
  },

  hi: {
    app: { circles: "वृत्त प्रमेय", triangles: "त्रिभुज प्रमेय", qa: "प्रश्न-उत्तर" },
    ui: { prev: "◀", next: "▶", instructions: "निर्देश" },
    circles: {
      tabs: { subtended: "उपस्थित कोण", cyclic: "चक्रवृत्त चतुर्भुज", altsegment: "वैकल्पिक खंड प्रमेय" },
      labels: {
        tangentAtA: "A पर स्पर्शरेखा",
        centralEquals: "∠AOB ≈ 2 × ∠ACB",
        // in strings.hi.circles.labels (Hindi)
        altSegmentEq: "स्पर्शरेखा–जीवा का कोण  ≈  ∠ACB",

        sameChord: "∠ACB ≈ ∠ADB (एक ही जीवा AB)",
        sumOpp180: "चक्रवृत्त चतुर्भुज में विपरीत कोणों का योग 180° होता है"
      },
      instructions: {
        subtended: [
          "A और B को वृत्त पर घुमा कर जीवा AB बदलें।",
          "C या D को परिधि पर घुमाएँ और कोण देखें।",
          "ध्यान दें: केंद्र कोण ∠AOB ≈ 2 × ∠ACB.",
          "छोटी/बड़ी चाप पर तुलना करें।"
        ],
        cyclic: [
          "A, B, C, D को वृत्त पर खींचकर चतुर्भुज बनाएँ।",
          "विपरीत कोणों का योग 180° के आसपास रहता है।",
          "किसी भी शीर्ष को हिलाएँ और जाँचें।"
        ],
        altsegment: [
          "A, B, C को वृत्त पर खींचें।",
          "A पर स्पर्शरेखा और जीवा AB का कोण ≈ ∠ACB.",
          "C को जीवा के दूसरी ओर ले जाकर देखें।"
        ]
      },
      questions: {
        subtended: [
          { id: "S1", prompt: "यदि ∠AOB = 60°, तो परिधि पर उपस्थित कोण कितना होगा?", rubricKey: "30" },
          { id: "S2", prompt: "चाप AB केंद्र पर 40° उपस्थित करती है। ∠ACB ज्ञात करें।", rubricKey: "20" }
        ],
        cyclic: [
          { id: "C1", prompt: "चक्रवृत्त चतुर्भुज में ∠A + ∠C = ?", rubricKey: "180" },
          { id: "C2", prompt: "यदि ∠A = 115°, तो ∠C = ?", rubricKey: "65" }
        ],
        altsegment: [
          { id: "A1", prompt: "स्पर्शरेखा और जीवा का कोण वैकल्पिक ______ में कोण के बराबर होता है।", rubricKey: "खंड" },
          { id: "A2", prompt: "यदि A पर स्पर्शरेखा-जीवा कोण 40° है, तो ∠ACB = ?", rubricKey: "40" }
        ]
      }
    },
    triangles: {
      tabs: {
        sum: "कोण योग", isosceles: "समद्विबाहु", exterior: "बाह्य कोण",
        mid: "मध्य खंड", proportionality: "समरूप अनुपात", bisector: "कोण समद्विभाजक"
      },
      labels: { bisector: "समद्विभाजक", parallel: "DE ∥ BC", ratioBDDC: "BD/DC", ratioABAC: "AB/AC", },
      instructions: {
        sum: [
          "A, B, C को खींचकर त्रिभुज बदलें।",
          "∠A, ∠B, ∠C बदलते देखें।",
          "योग हमेशा ≈ 180° रहता है।"
        ],
        isosceles: [
          "A, B, C को हिलाएँ; जाँचें AB = AC।",
          "आधार कोण ∠B और ∠C बराबर रहते हैं।"
        ],
        exterior: [
          "शीर्षों को खींचें; लाल रेखा बाह्य कोण दिखाती है।",
          "A पर बाह्य कोण ≈ ∠B + ∠C."
        ],
        mid: [
          "D और E, AB और AC के मध्यबिंदु हैं।",
          "DE ∥ BC और |DE| ≈ ½·|BC|."
        ],
        proportionality: [
          "AB पर स्लाइडर से t बदलें।",
          "DE ∥ BC ⇒ AD/DB = AE/EC."
        ],
        bisector: [
          "A से BC पर AD कोण समद्विभाजक है।",
          "जाँचें BD/DC = AB/AC."
        ],
      },
      questions: {
        sum: [
          { id: "T1", prompt: "किसी भी त्रिभुज में ∠A + ∠B + ∠C = ?", rubricKey: "180" },
          { id: "T2", prompt: "यदि ∠A = 50° और ∠B = 65°, तो ∠C = ?", rubricKey: "65" },
        ],
        isosceles: [
          { id: "I1", prompt: "ΔABC में AB = AC है। कौन से आधार कोण बराबर हैं?", rubricKey: "B और C" },
          { id: "I2", prompt: "यदि AB = AC और ∠B = 42°, तो ∠C = ?", rubricKey: "42" },
        ],
        exterior: [
          { id: "E1", prompt: "A पर बाह्य कोण किन दो आंतरिक कोणों के योग के बराबर है?", rubricKey: "B और C" },
          { id: "E2", prompt: "यदि A पर बाह्य कोण 118° और ∠B = 45° है, तो ∠C = ?", rubricKey: "73" },
        ],
        mid: [
          { id: "M1", prompt: "दो भुजाओं के मध्यबिंदुओं को मिलाने वाली रेखा तीसरी भुजा के ____ और उसकी लंबाई ____ होती है।", rubricKey: "समांतर, आधी" },
          { id: "M2", prompt: "यदि BC = 14 से.मी., तो DE (मध्य खंड) = ?", rubricKey: "7" },
        ],
        proportionality: [
          { id: "P1", prompt: "यदि DE ∥ BC, तो AD/DB = AE/EC. सत्य या असत्य?", rubricKey: "सत्य" },
          { id: "P2", prompt: "DE ∥ BC तथा AD:DB = 2:3, तब AE:EC = ?", rubricKey: "2:3" },
        ],
        bisector: [
  {
    id: "B1",
    prompt: "A से BC पर कोण समद्विभाजक AD। तब BD/DC = ____ / ____.",
    rubricKey: "AB/AC",
    exerciseCode: "TRI_BISECTOR_Q1",
  },
  {
    id: "B2",
    prompt: "यदि AB = 6 और AC = 9, तो BD:DC = ?",
    rubricKey: "2:3",
    exerciseCode: "TRI_BISECTOR_Q2",
  },

  // ✅ NEW (3 questions)
  {
    id: "B3",
    prompt: "△ABC में AD ∠A का कोण समद्विभाजक है। यदि AB = 10 और AC = 15, तो BD:DC = ?",
    rubricKey: "2:3",
    exerciseCode: "TRI_BISECTOR_Q3",
  },
  {
    id: "B4",
    prompt: "△ABC में AD ∠A का कोण समद्विभाजक है। यदि BD = 6 और DC = 9, तो AB:AC = ?",
    rubricKey: "2:3",
    exerciseCode: "TRI_BISECTOR_Q4",
  },
  {
    id: "B5",
    prompt: "△ABC में AD ∠A का कोण समद्विभाजक है। यदि AB:AC = 5:7 और BC = 36, तो BD = ?",
    rubricKey: "15",
    exerciseCode: "TRI_BISECTOR_Q5",
  },
],

      }
    }
  }
};

export default strings;
