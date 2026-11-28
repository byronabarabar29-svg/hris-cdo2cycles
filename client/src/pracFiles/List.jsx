import React from 'react'

export const List = ({fruits}) => {

    const items = fruits
    
    const itemList = items?.map(item =>(
        item.name.toLowerCase() == "coconut" || item.name.toLowerCase() == "pineapple" ? 
        <li key={item.name}>{item.details}</li> : 
        <li key={item.name}>{item.name} : {item.details}</li>
    ))

    console.log(fruits)
    return (
    <>
        <ul>{itemList}</ul>
    </>
  )
}
