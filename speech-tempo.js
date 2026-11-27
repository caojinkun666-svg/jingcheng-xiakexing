export const speechSpeed=1.2;

export function paceSpeech(ctx,buffer,pitch=1,pace=1){
 // Use waveform-similarity overlap-add to retain the voice's register while adjusting cadence.
 const stretch=pitch/(pace*speechSpeed);
 if(Math.abs(stretch-1)<.018)return buffer;
 const data=buffer.getChannelData(0),sr=buffer.sampleRate,hop=Math.round(sr*.018),span=2*hop;
 if(data.length<span*3)return buffer;
 const output=ctx.createBuffer(1,Math.round(data.length*stretch),sr),out=output.getChannelData(0);
 out.set(data.subarray(0,Math.min(span,out.length)));
 for(let dest=hop;dest<out.length;dest+=hop){
  const expected=Math.round(dest/stretch),radius=Math.round(sr*.005);
  const low=Math.max(0,expected-radius),high=Math.min(data.length-span,expected+radius);
  let best=Math.min(Math.max(0,expected),data.length-span),score=-Infinity;
  for(let j=low;j<=high;j+=4){
   let dot=0,power=.000001;
   for(let k=0;k<hop&&dest+k<out.length;k+=8){const x=data[j+k];dot+=x*out[dest+k];power+=x*x;}
   const match=dot/Math.sqrt(power);if(match>score){best=j;score=match;}
  }
  for(let k=0;k<span&&dest+k<out.length;k++){
   const fade=Math.min(1,k/hop);out[dest+k]=out[dest+k]*(1-fade)+data[best+k]*fade;
  }
 }
 return output;
}
