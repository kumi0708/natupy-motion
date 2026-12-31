#pragma once
#include "ProceduralMeshComponent.h"

// Swept-back locks and a coiled bun. Centimetres relative to the head centre;
// +X points back, Y across, Z up. Generated once and parented to the head pose.
inline void BuildLocks(UProceduralMeshComponent* Hair)
{
 TArray<FVector> P,N;
 TArray<int32> Index;
 TArray<FVector2D> U;
 FRandomStream Random(613);
 auto Strip=[&](int Count,auto Eval,double Seed){
  const int Start=P.Num();
  for(int j=0;j<=Count;++j)
  {
   double t=double(j)/Count;
   FVector A=Eval(t,-1.),B=Eval(t,1.);
   FVector Along=Eval(FMath::Min(1.,t+.002),0.)-Eval(FMath::Max(0.,t-.002),0.);
   FVector Normal=((B-A)^Along).GetSafeNormal();
   if((Normal|A)<0) Normal*=-1;
   P.Add(A); P.Add(B); N.Add(Normal); N.Add(Normal);
   U.Add({Seed,t}); U.Add({Seed+.018,t});
   if(j<Count)
   {
    int I=Start+j*2;
    if((((B-A)^Along)|Normal)>0) Index.Append({I,I+2,I+1,I+1,I+2,I+3});
    else Index.Append({I,I+1,I+2,I+1,I+3,I+2});
   }
  }
 };
 // Elevation from the crown to the temples, ears and nape.
 auto Scalp=[](double a,double t,double Height){
  const double Back=.5-.5*cos(a);
  const double Limit=1.04+1.20*Back+.05*sin(a*4+.6)+.022*sin(a*7)-.14*pow(sin(a),12);
  const double Tuck=FMath::Square(FMath::Max(0.,1.-t*3.8));
  double b=Limit*(1-t)+.015;
  const double Radius=10.6+Height-.77*Tuck-2.25*Back*Tuck;
  return FVector(.48-Radius*sin(b)*cos(a),(8.32+Height-.68*Tuck)*sin(b)*sin(a),1.6+(10.65+Height-.63*Tuck)*cos(b));
 };
 for(int i=0;i<240;++i)
 {
  Strip(32,[&](double t,double Side){
   const double a=2*UE_DOUBLE_PI*(i+.55*Side)/240.;
   FVector V=Scalp(a,t,.28+.66*sin(UE_DOUBLE_PI*t)*(.5+.5*cos(a)));
   V.X+=4*t*t; V.Y+=1.6*sin(t*3.14)*cos(a);
   return V;
  },i*.018);
 }
 for(int i=0;i<850;++i)
 {
  double A=2.*UE_DOUBLE_PI*i/850;
  double Lift=Random.FRandRange(.04f,.82f),W=Random.FRandRange(.015f,.021f);
  double Start=Random.FRandRange(-.009f,.015f);
  Strip(28,[&](double t,double Side){
   double a=A+Side*W+.09*sin(t*3.14)*sin(A);
   FVector V=Scalp(a,Start+(1.-Start)*t,Lift);
   V.X+=4*t*t; V.Y+=1.6*sin(t*3.14)*cos(a);
   V.Z+=.23*sin(A*21+t*5); V.Y+=.19*sin(A*13+t*8);
   return V;
  },Random.FRand());
 }
 // Short flyaways cross the hairline and soften the outline at the temples.
 for(int i=0;i<240;++i)
 {
  double A=Random.FRandRange(-1.58f,1.58f), H=Random.FRandRange(.08f,.64f);
  Strip(16,[&](double t,double Side){
   double a=A+Side*.003*(.2+t)+.14*t*sin(A*4);
   FVector V=Scalp(a,t*.44-.08,H);
   V.X+=.65*t*t;
   V.Y+=1.52*sin(t*1.3)*cos(a);
   V.Z+=.19*sin(A*36+t*6);
   return V;
  },Random.FRand());
 }
 for(int i=0;i<360;++i)
 {
  double A=i*2.*UE_DOUBLE_PI/360,R=Random.FRandRange(4.3f,5.05f);
  Strip(26,[&](double t,double Side){
   double a=A+Side*.032+t*2.4,b=.025+3.09*t;
   return FVector(9.8+R*sin(b)*cos(a),R*sin(b)*sin(a),10.7+R*cos(b));
  },Random.FRand());
 }
 for(int s:{-1,1}) for(int i=0;i<35;++i)
 {
  double L=Random.FRandRange(4.f,7.5f),D=Random.FRandRange(-.32f,.32f);
  Strip(18,[&](double t,double Side){
   return FVector(-3.7+D+Side*.062*(1-.94*t)+.64*sin(4*t+D),s*(7.15+.42*t+.39*D),4.8-t*L);
  },Random.FRand());
 }
 Hair->CreateMeshSection(0,P,Index,N,U,{}, {},false);
}
