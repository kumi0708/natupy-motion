#pragma once
#include "ProceduralMeshComponent.h"

// Local coordinates are metres (left, up, forward). All sections share the same
// projection as the sampled thorax. UV tile index selects the material finish.
namespace Race
{
using V = FVector;
using C = FLinearColor;
const C Carbon(.012f,.019f,.028f), Graphite(.034f,.048f,.066f), Jade(.023f,.135f,.16f),
        Ice(.42f,.74f,.68f), Bone(.6f,.64f,.62f), Orange(.95f,.17f,.035f);

struct FSurface
{
 TArray<V> Points,Normals;
 TArray<FVector2D> UV;
 TArray<C> Colors;
 TArray<int32> Tri;
 TFunction<V(V)> ToWorld;
 TFunction<void(int,int,int,TArrayView<V>)> Solve;
 TFunction<void(int,V,V,V,V,V,V,double)> Pose;
 bool First;
 explicit FSurface(TFunction<V(V)> Transform,bool Initial):ToWorld(MoveTemp(Transform)),First(Initial){}

 // Sweep elliptical rings along a bone. The radii are sampled from a smooth
 // longitudinal profile. Duplicate the rear UV seam but smooth normals across it.
 template<typename F>
 void Tube(V Start,V End,std::initializer_list<FVector2D> Profile,int Tile,F Paint,int Sides=32,int Rows=24,int Panel=-1)
 {
  const int Base=Points.Num(), Pitch=Sides+1;
  const V Axis=(End-Start).GetSafeNormal();
  const V Front=(Axis^V(1,0,0)).GetSafeNormal();
  const V Across=(Front^Axis).GetSafeNormal();
  const auto* P=Profile.begin();
  const int Last=int(Profile.size())-1;
  for(int j=0;j<=Rows;++j)
  {
   double t=double(j)/Rows;
   int k=FMath::Min(Last-1,int(t*Last));
   FVector2D R=FMath::CubicInterp(P[k],(P[k+1]-P[FMath::Max(0,k-1)])*.5,
    P[k+1],(P[FMath::Min(Last,k+2)]-P[k])*.5,t*Last-k);
   for(int i=0;i<=Sides;++i)
   {
    double u=double(i)/Sides,a=(u-.5)*2*UE_DOUBLE_PI;
    V Q=FMath::Lerp(Start,End,t)+Across*(sin(a)*R.X)+Front*(cos(a)*R.Y);
    C Color=Paint(Q,t,a);
    Points.Add(Q);
    UV.Add({Tile+.001+.998*u,.001+.998*t});
    Colors.Add(Color);
    if(First && i<Sides && j<Rows)
    {
     int n=Base+j*Pitch+i;
     Tri.Append({n,n+Pitch,n+1,n+1,n+Pitch,n+Pitch+1});
    }
   }
  }
  if(Panel>=0) Solve(Panel,Sides,Rows,MakeArrayView(Points.GetData()+Base,Points.Num()-Base));
  for(int k=Base;k<Points.Num();++k) Points[k]=ToWorld(Points[k]);
  for(int j=0;j<=Rows;++j) for(int i=0;i<=Sides;++i)
  {
   int n=Base+j*Pitch+i;
   V U=Points[n+(i==Sides?1-Sides:1)]-Points[n-(i==0?1-Sides:1)];
   V D=Points[n+(j==Rows?0:Pitch)]-Points[n-(j==0?0:Pitch)];
   Normals.Add((U^D).GetSafeNormal());
  }
 }
 void Oval(V A,V B,double W,double Depth,C Tint,int Tile=2,int Sides=24)
 {
  Tube(A,B,{{.001,.001},{.66*W,.66*Depth},{.89*W,.89*Depth},{W,Depth},
    {.89*W,.89*Depth},{.66*W,.66*Depth},{.001,.001}},Tile,[=](V&,double,double){return Tint;},Sides,12);
 }
 void Show(UProceduralMeshComponent* Mesh)
 {
  if(First) Mesh->CreateMeshSection_LinearColor(2,Points,Tri,Normals,UV,Colors,{},false,false);
  else Mesh->UpdateMeshSection_LinearColor(2,Points,Normals,UV,Colors,{},false);
 }
};

inline void Suit(FSurface& M,int Motion,double Phase,double Rise,double Lag,double Swing)
{
 const bool Run=Motion==0, Walk=Motion==1, Jump=Motion==2;
 const double Crouch=FMath::Clamp(-Rise/.137,0.,1.);
 const double Flight=Jump?FMath::Max(0.,Rise):0.;
 const double Pump=Run?1.:Walk?.5:0.;
 auto Down=[](double y,double z=0.){return V(0,y,z);};
 M.Tube(Down(-.211,-.036),Down(-.448,-.048),
  {{.111,.067},{.138,.083},{.172,.12},{.172,.12},{.155,.104},{.101,.08},{.025,.02}},1,
  [](V&,double t,double a){return t<.22?Carbon:(fabs(sin(a))>.94?Jade:Graphite);},56,32);
 for(int s:{-1,1})
 {
  const int SideBase=s<0?0:4;
  // Foot targets follow a treadmill path with a planted stance and raised recovery.
  double a=Phase+(s<0?UE_DOUBLE_PI:0.);
  double Stride=Run?.295:Walk?.238:0.;
  double Lift=pow(FMath::Max(0.,-sin(a)),1.6)*(Run?.29:Walk?.095:0.);
  double Reach=Stride*cos(a);
  V Hip(s*.095,-.345,-.036-.028*Crouch);
  V Ankle(s*.108,-1.153-Rise+Lift+Flight,-.045+Reach);
  if(Jump) Ankle.Z+=.04*Crouch;
  V Line=Ankle-Hip;
  double Length=Line.Size();
  const double Segment=Run?.436:Walk?.428:.408;
  V Bend=(V(1,0,0)^Line).GetSafeNormal()*-1;
  V Knee=(Hip+Ankle)*.5+Bend*sqrt(FMath::Max(.0004,Segment*Segment-.25*Length*Length));
  double Flex=(Knee-(Hip+Ankle)*.5).Size();
  auto Fabric=[&](V& Q,double t,double u){
   double Outer=s*sin(u);
   double Folds=.0038*exp(-FMath::Square((t-.89)/.12))*sin(t*76+4*sin(u)+Lag*2)*Flex*4;
   Q.Z+=cos(u)*Folds;
   if(fabs(Outer-.81)<.047 && t<.81) return Ice;
   if(Outer>.78 && t<.84) return Jade;
   if(t>.8 && cos(u)>.35) return Carbon;
   return Graphite;
  };
  M.Tube(Hip+(Hip-Knee)*.115,Knee+(Knee-Hip)*.095,
   {{.073,.078},{.091,.102},{.087,.094},{.079,.082},{.066,.073},{.055,.063},{.051,.055},{.042,.042}},1,Fabric,40,36,SideBase);
  M.Tube(Knee+(Knee-Ankle)*.104,Ankle,
   {{.04,.044},{.055,.06},{.059,.066},{.055,.062},{.044,.052},{.035,.041},{.031,.033},{.034,.037}},1,
   [&](V& Q,double t,double u){
    Q.Z-=.018*sin(t*UE_DOUBLE_PI);
    if(t>.89) return Carbon;
    if(t>.8 && t<.845) return Ice;
    if(t<.18) return Carbon;
    return s*sin(u)>.71?Jade:Graphite;
   },36,32,SideBase+1);
  // Layered shoe upper, outsole, heel tab and crossed lace strips.
  double Pitch=Lift*3.1+Flight*.95;
  auto Shoe=[&](double h,double z){return Ankle+V(0,h*cos(Pitch)-z*sin(Pitch),h*sin(Pitch)+z*cos(Pitch));};
  M.Tube(Shoe(-.025,-.068),Shoe(-.052,.194),
   {{.012,.021},{.046,.065},{.05,.062},{.049,.049},{.055,.034},{.054,.03},{.045,.024},{.012,.008}},2,
   [](V&,double t,double u){return t<.17?Orange:(cos(u)>.32?Graphite:Carbon);},32,24);
  M.Tube(Shoe(-.075,-.071),Shoe(-.073,.198),
   {{.009,.006},{.047,.024},{.05,.023},{.048,.02},{.056,.019},{.058,.018},{.046,.015},{.012,.005}},2,
   [](V&,double t,double u){return cos(u)<-.38?Carbon:(t<.17?Jade:Bone);},32,24);
  for(int n=0;n<5;n++)
  {
   V A=Shoe(.025-n*.009,.031+n*.018);
   M.Oval(A+V(-.029,.004,0),A+V(.029,-.004,.009),.003,.003,Ice,2,10);
  }
  // Opposing shoulder drive with flexion at the elbow.
  double Arm=-Pump*cos(a-.24);
  double Raise=Jump?FMath::Clamp(.38+Flight*4-Crouch*.6,0.,1.1):0.;
  V Shoulder(s*.17,.115,-.035);
  M.Oval(Shoulder+Down(.052),Shoulder-Down(.078),.062,.069,Jade,1,32);
  double Angle=.92*Arm-.21*Pump+Raise*2.55-.16;
  V Elbow=Shoulder+V(s*(.045+.045*Raise),-.291*cos(Angle),.291*sin(Angle));
  double Lower=Angle+.32+Pump*1.12;
  V Wrist=Elbow+V(-s*(.03+.064*FMath::Max(0.,Arm)),-.248*cos(Lower),.248*sin(Lower));
  M.Tube(Shoulder+(Shoulder-Elbow)*.181,Elbow+(Elbow-Shoulder)*.105,
   {{.003,.004},{.055,.066},{.064,.071},{.057,.064},{.051,.058},{.046,.049},{.042,.045},{.031,.033}},1,
   [&](V& Q,double t,double u){
    Q.X+=s*.0035*sin(t*55+2*cos(u)+Swing)*exp(-FMath::Square((t-.73)/.18));
    if(t>.41 && t<.47) return s==1?Orange:Ice;
    return s*sin(u)>.45?Jade:Graphite;
   },36,32,SideBase+2);
  M.Tube(Elbow+(Elbow-Wrist)*.10,Wrist,
   {{.032,.032},{.046,.048},{.049,.052},{.043,.046},{.034,.039},{.03,.031},{.031,.03}},1,
   [&](V& Q,double t,double u){
    Q.X+=s*.003*sin(t*64+sin(u)*3+Lag)*exp(-FMath::Square((t-.24)/.16));
    return t>.84?Carbon:(s*sin(u)>.62?Jade:Graphite);
   },32,28,SideBase+3);
  if(M.Pose)
  {
   M.Pose(s,Hip,Knee,Ankle,Shoulder,Elbow,Wrist,Pitch);
   continue;
  }
  V F=(Wrist-Elbow).GetSafeNormal(),Palm=Wrist+F*.068;
  M.Oval(Wrist-F*.022,Palm+F*.048,.038,.045,Carbon);
  V Side=(F^V(1,0,0)).GetSafeNormal();
  for(int n=0;n<4;n++)
  {
   V K=Palm+Side*((n-1.5)*.019);
   M.Oval(K+F*.006,K+F*.066-V(s*.02,0,0),.022,.011,Graphite,2,12);
  }
  M.Oval(Wrist+Side*.027,Palm+Side*.047-V(s*.024,0,0),.018,.018,Carbon);
 }
}
}
