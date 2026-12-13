export type Pose={head:[number,number];body:number[];arm:number[];leg:number[];arm2?:number[];leg2?:number[];equipment?:string}
type Pair=[Pose,Pose]
const stand:Pose={head:[110,35],body:[110,53,110,111],arm:[110,62,89,88,89,115],leg:[110,111,110,151,110,190,136,190]}
const squat:Pose={head:[132,69],body:[125,86,91,127],arm:[122,88,145,107,170,107],leg:[91,127,142,145,126,190,152,190]}
const hinge:Pose={head:[167,92],body:[149,96,91,111],arm:[149,98,151,132,151,158],leg:[91,111,117,151,104,190,129,190]}
const lunge:Pose={head:[110,61],body:[110,78,110,132],arm:[110,83,91,110,91,134],leg:[110,132,158,132,158,190,181,190],leg2:[110,132,68,181,30,181,20,190]}
const splitStand:Pose={...stand,leg2:[110,111,77,149,50,190,33,190],leg:[110,111,149,150,156,190,180,190]}
const pressLow:Pose={head:[168,101],body:[150,114,85,114],arm:[150,114,139,136,139,92],leg:[85,114,55,145,55,190,32,190],equipment:'M55 125 H170 M90 125 V190 M155 125 V190'}
const pressHigh:Pose={...pressLow,arm:[150,114,150,72,150,45]}
const seated:Pose={head:[110,45],body:[110,63,110,121],arm:[110,72,92,101,91,124],leg:[110,121,153,121,153,190,179,190],equipment:'M80 130 H130 M100 130 V190'}
const overheadLow:Pose={...stand,arm:[110,62,86,82,86,47],arm2:[110,62,134,82,134,47]}
const overheadHigh:Pose={...stand,arm:[110,62,90,39,90,12],arm2:[110,62,130,39,130,12]}
const pushupHigh:Pose={head:[168,89],body:[150,101,93,122],arm:[150,101,151,145,151,183],leg:[93,122,48,153,25,183,45,183]}
const pushupLow:Pose={head:[171,137],body:[151,143,92,153],arm:[151,143,125,160,151,183],leg:[92,153,45,169,25,183,45,183]}
const curlLow:Pose={...stand,arm:[110,62,89,90,90,126]}
const curlHigh:Pose={...stand,arm:[110,62,89,90,118,72]}
const plank:Pose={head:[168,127],body:[150,140,93,151],arm:[150,140,150,183,180,183],leg:[93,151,48,171,25,183,45,183]}
const pullLow:Pose={head:[110,67],body:[110,85,110,140],arm:[110,85,82,51,82,19],arm2:[110,85,138,51,138,19],leg:[110,140,100,168,100,195],leg2:[110,140,120,168,120,195],equipment:'M45 15 H175'}
const pullHigh:Pose={...pullLow,head:[110,22],body:[110,40,110,95],arm:[110,40,76,65,82,19],arm2:[110,40,144,65,138,19],leg:[110,95,100,128,100,155],leg2:[110,95,120,128,120,155]}
const rowLong:Pose={...hinge,arm:[149,98,152,133,152,166]}
const rowShort:Pose={...hinge,arm:[149,98,112,107,145,126]}
const sitRowLong:Pose={...seated,arm:[110,72,145,87,181,90],leg:[110,121,159,145,181,155],equipment:'M70 132 H132 M100 132 V190 M196 62 V190'}
const sitRowShort:Pose={...sitRowLong,arm:[110,72,88,97,121,97]}
const bridgeLow:Pose={head:[44,161],body:[61,174,110,180],arm:[61,174,86,184,108,184],leg:[110,180,148,136,171,190,195,190],leg2:[110,180,138,139,147,100]}
const bridgeHigh:Pose={...bridgeLow,body:[61,174,110,141],leg:[110,141,148,136,171,190,195,190],leg2:[110,141,143,95,160,65]}
const lateral:Pose={...stand,arm:[110,62,78,64,43,65],arm2:[110,62,142,64,177,65]}
const jackWide:Pose={...overheadHigh,leg:[110,111,80,151,56,190,36,190],leg2:[110,111,140,151,164,190,184,190]}
const jackNarrow:Pose={...stand,arm2:[110,62,132,88,133,115],leg2:[110,111,118,151,118,190,140,190]}
const quadruped:Pose={head:[167,103],body:[151,112,78,112],arm:[151,112,151,147,151,190],leg:[78,112,78,159,40,159,32,190]}
const cat:Pose={...quadruped,head:[163,137],body:[151,122,115,89,78,112],arm:[151,122,151,155,151,190]}
const cow:Pose={...quadruped,head:[170,88],body:[151,112,115,133,78,112]}
const walkA:Pose={...stand,arm:[110,62,90,83,68,88],arm2:[110,62,130,86,142,105],leg:[110,111,143,153,168,190,191,190],leg2:[110,111,83,150,49,182,30,190]}
const walkB:Pose={...walkA,arm:walkA.arm2!,arm2:walkA.arm,leg:walkA.leg2!,leg2:walkA.leg}
const deadBugA:Pose={head:[39,163],body:[56,175,112,175],arm:[58,175,58,130,58,98],arm2:[58,175,80,136,80,99],leg:[112,175,112,127,155,127],leg2:[112,175,124,135,160,135]}
const deadBugB:Pose={...deadBugA,arm:[58,175,32,160,13,146],leg2:[112,175,158,164,200,161]}
const kneeRaise:Pose={...pullLow,leg:[110,140,147,140,147,172],leg2:[110,140,137,140,137,172]}
const calfHigh:Pose={...stand,head:[110,26],body:[110,44,110,102],arm:[110,53,89,79,89,106],leg:[110,102,110,142,110,181,136,190]}
const legPressA:Pose={head:[58,105],body:[72,118,101,156],arm:[72,118,96,139,115,135],leg:[101,156,150,105,181,147],equipment:'M30 80 L102 178 H130 M170 120 L200 160'}
const legPressB:Pose={...legPressA,leg:[101,156,145,128,184,96],equipment:'M30 80 L102 178 H130 M170 70 L200 110'}
const bikeA:Pose={head:[142,68],body:[126,78,97,122],arm:[126,78,155,112,179,103],leg:[97,122,137,146,121,173],leg2:[97,122,83,147,105,165],equipment:'M65 184 A25 25 0 1 0 115 184 A25 25 0 1 0 65 184 M135 184 A25 25 0 1 0 185 184 A25 25 0 1 0 135 184 M92 182 L97 122 160 184 92 182 M160 184 L179 103'}
const bikeB:Pose={...bikeA,leg:bikeA.leg2!,leg2:bikeA.leg}
const rowerA:Pose={...sitRowLong,head:[130,82],body:[115,96,100,146],arm:[115,96,148,115,181,115],leg:[100,146,145,115,181,174],equipment:'M28 180 H200 M180 110 V180'}
const rowerB:Pose={...rowerA,head:[83,82],body:[87,98,75,146],arm:[87,98,62,121,102,121],leg:[75,146,125,160,181,174]}
const dipHigh:Pose={...seated,head:[90,55],body:[90,73,90,131],arm:[90,82,67,110,67,137],leg:[90,131,145,150,177,190],equipment:'M30 142 H74 M45 142 V190'}
const dipLow:Pose={...dipHigh,head:[90,82],body:[90,100,90,158],arm:[90,107,55,103,67,137],leg:[90,158,145,165,177,190]}
const facePull:Pose={...stand,arm:[110,62,136,65,125,37],arm2:[110,62,84,65,95,37],equipment:'M187 30 V190'}
const faceLong:Pose={...stand,arm:[110,62,148,53,175,40],equipment:'M187 30 V190'}
const pushDown:Pose={...stand,arm:[110,62,95,91,125,112],equipment:'M170 10 V190'}
const pushDownEnd:Pose={...pushDown,arm:[110,62,95,91,100,133]}
const pullover:Pose={...pressHigh,arm:[150,114,176,85,200,69]}
const pike:Pose={...pushupHigh,head:[165,136],body:[150,140,92,80],arm:[150,140,151,161,151,183],leg:[92,80,61,132,25,183,45,183]}
const pikeLow:Pose={...pike,head:[165,161],body:[150,160,92,80],arm:[150,160,127,145,151,183]}
const proneY:Pose={head:[167,159],body:[150,173,85,174],arm:[150,173,169,143,197,124],leg:[85,174,54,182,25,185,15,185]}
const proneT:Pose={...proneY,arm:[150,173,126,145,103,125]}
const hipA:Pose={head:[110,65],body:[110,83,110,140],arm:[110,90,85,116,70,160],leg:[110,140,155,140,155,186,180,186],leg2:[110,140,68,169,102,183]}
const hipB:Pose={...hipA,leg:[110,140,65,140,65,186,40,186],leg2:[110,140,152,169,118,183]}
const bookA:Pose={head:[55,150],body:[73,164,125,164],arm:[73,164,114,138,156,125],leg:[125,164,160,130,190,160]}
const bookB:Pose={...bookA,arm:[73,164,45,138,18,125]}
const couchA:Pose={...lunge,leg2:[110,132,65,178,65,100],equipment:'M25 90 H65 M25 90 V190'}
const couchB:Pose={...couchA,head:[110,43],body:[110,61,110,132],arm:[110,72,91,100,91,130]}
const stretchA:Pose={head:[150,106],body:[136,118,95,130],arm:[136,118,136,153,136,190],leg:[95,130,155,143,155,190,180,190],leg2:[95,130,60,158,25,190,15,190]}
const stretchB:Pose={...stretchA,arm:[136,118,160,83,178,45]}
const trapLow:Pose={...squat,arm:[122,88,124,131,124,158],equipment:'M80 166 H165'}
const trapHigh:Pose={...stand,arm:[110,62,100,96,100,135],equipment:'M75 142 H145'}
const backSquatA:Pose={...stand,arm:[110,62,87,83,79,56],equipment:'M68 56 H149'}
const backSquatB:Pose={...squat,arm:[122,88,100,107,89,81],equipment:'M78 81 H158'}
const gobletA:Pose={...stand,arm:[110,62,132,87,126,64],equipment:'M123 57 L131 72'}
const gobletB:Pose={...squat,arm:[122,88,145,107,145,80],equipment:'M140 73 L150 88'}
const invertedA:Pose={...pullLow,head:[161,120],body:[145,132,85,153],arm:[145,132,145,100,145,75],arm2:undefined,leg:[85,153,50,174,25,190,45,190],leg2:undefined,equipment:'M60 70 H190 M65 70 V190 M185 70 V190'}
const invertedB:Pose={...invertedA,head:[161,86],body:[145,98,85,139],arm:[145,98,123,112,145,75],leg:[85,139,50,166,25,190,45,190]}
export const motionPoses:Record<string,Pair>={
 'back-squat':[backSquatA,backSquatB],'goblet-squat':[gobletA,gobletB],'leg-press':[legPressA,legPressB],'bw-squat':[stand,squat],
 'split-squat':[splitStand,lunge],'walking-lunge':[splitStand,lunge],'rdl':[trapHigh,hinge],'trap-deadlift':[trapLow,trapHigh],'db-rdl':[trapHigh,hinge],'glute-bridge':[bridgeLow,bridgeHigh],
 'bench':[pressLow,pressHigh],'db-press':[pressLow,pressHigh],'pushup':[pushupHigh,pushupLow],'ohp':[overheadLow,overheadHigh],'db-ohp':[{...overheadLow,leg:seated.leg,equipment:seated.equipment},{...overheadHigh,leg:seated.leg,equipment:seated.equipment}],'pike-pushup':[pike,pikeLow],
 'barbell-row':[rowLong,rowShort],'cable-row':[sitRowLong,sitRowShort],'db-row':[rowLong,rowShort],'inverted-row':[invertedA,invertedB],'pullup':[pullLow,pullHigh],'lat-pulldown':[{...pullLow,leg:seated.leg,equipment:'M45 15 H175 M80 145 H135 M100 145 V190'},{...pullLow,arm:[110,85,82,112,82,64],arm2:[110,85,138,112,138,64],leg:seated.leg,equipment:'M45 15 H175 M80 145 H135 M100 145 V190'}],'db-pullover':[pressHigh,pullover],'towel-row':[sitRowLong,sitRowShort],
 'lateral-raise':[jackNarrow,lateral],'face-pull':[faceLong,facePull],'reverse-snow':[proneY,proneT],'db-curl':[curlLow,curlHigh],'triceps-pushdown':[pushDown,pushDownEnd],'bench-dip':[dipHigh,dipLow],'calf-raise':[stand,calfHigh],
 'plank':[plank,plank],'dead-bug':[deadBugA,deadBugB],'hanging-raise':[pullLow,kneeRaise],'bike-intervals':[bikeA,bikeB],'rower':[rowerA,rowerB],'jumping-jacks':[jackNarrow,jackWide],'burpee':[squat,pushupHigh],'brisk-walk':[walkA,walkB],
 'catcow':[cat,cow],'hip90':[hipA,hipB],'thoracic':[bookA,bookB],'couch':[couchA,couchB],'worlds-greatest':[stretchA,stretchB]
}
